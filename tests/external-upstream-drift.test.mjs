import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDriftPlan,auditUpstreamDrift} from '../scripts/external-materials/upstream-drift.mjs';
import {collectUpstreamSnapshot} from '../scripts/external-materials/upstream-observe.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../docs/dev/external-materials/'+name,import.meta.url),'utf8'));
const intake=read('intake.json'),rights=read('study-rights.json'),plan=buildDriftPlan(intake,rights),observedAt='2026-12-13T00:00:00Z';
const snapshot=()=>({version:1,scope:'upstream-drift-observation',observedAt,sources:plan.map(s=>({id:s.id,repository:s.repository,commit:s.commit,status:'observed',files:s.paths.map(p=>({path:p.path,kind:'blob',blob:p.blob}))}))});
const audit=s=>auditUpstreamDrift(plan,s);
test('tracked paths cover all observed sources, scoped rights and blocked roots without promotion',()=>{
 assert.equal(plan.length,intake.sources.length);assert.equal(plan.reduce((n,s)=>n+s.paths.length,0),58);
 const report=audit(snapshot());assert.equal(report.ok,true);assert.equal(report.counts.unchanged,10);assert.equal(report.counts.blocked,1);assert.equal(report.reviewRequired,false);assert.equal(report.productionPromotion,false);assert.ok(report.rows.every(r=>r.approval===false));
});
test('different revision alone, changed root license and removed code are distinguished',()=>{
 const a=snapshot();a.sources[0].commit='1'.repeat(40);assert.equal(audit(a).counts.revisionOnly,1);
 const s=plan[0],license=s.paths.find(p=>p.roles.includes('license'));a.sources[0].files.find(f=>f.path===license.path).blob='2'.repeat(40);assert.equal(audit(a).counts.rightsDrift,1);
 const b=snapshot(),src=plan.find(p=>p.paths.some(f=>f.roles.length===1&&f.roles[0]==='source')),record=b.sources.find(p=>p.id===src.id);record.commit='3'.repeat(40);const f=record.files.find(f=>f.path===src.paths.find(x=>x.roles.length===1&&x.roles[0]==='source').path);f.kind='missing';f.blob=null;assert.equal(audit(b).counts.sourceDrift,1);assert.equal(audit(b).reviewRequired,true);
});
for(const [label,mutate] of [['missing source',s=>s.sources.pop()],['duplicate source',s=>s.sources.push(s.sources[0])],['missing path',s=>s.sources[0].files.pop()],['duplicate path',s=>s.sources[0].files.push(s.sources[0].files[0])],['immutable contradiction',s=>s.sources[0].files[0].blob='2'.repeat(40)],['wrong repo',s=>s.sources[0].repository='https://github.com/elsewhere/other'],['missing blob',s=>s.sources[0].files[0].blob=null]]){
 test('rejects '+label,()=>{const s=snapshot();mutate(s);assert.equal(audit(s).ok,false);});
}
test('unavailable is review required, not an assertion of deletion',()=>{
 const s=snapshot();s.sources[0]={...s.sources[0],status:'unavailable',reason:'tree-truncated',files:[]};const r=audit(s);assert.equal(r.ok,true);assert.equal(r.counts.unavailable,1);assert.equal(r.reviewRequired,true);assert.deepEqual(r.rows[0].changes,[]);
});
test('rejects conflicting pinned evidence and blocked scoped adoption',()=>{
 const a=structuredClone(rights);a.sources[0].licenseFile.blob='9'.repeat(40);assert.throws(()=>buildDriftPlan(intake,a));
 const b=structuredClone(intake);b.sources.find(s=>s.url===rights.sources[0].repository).decision='blocked';assert.throws(()=>buildDriftPlan(b,rights));
});
test('collector resolves one immutable tree, checks only tracked regular blobs and sends GET without redirects',async()=>{
 const s=plan[0],treeSha='a'.repeat(40),commit='b'.repeat(40),requests=[];
 const files=s.paths.map(p=>({path:p.path,type:'blob',mode:'100644',sha:p.blob}));files[0].mode='120000';files.pop();
 const mock=async(url,opts)=>{requests.push({url,method:opts.method,redirect:opts.redirect});return Response.json(url.includes('/commits?')?[{sha:commit,commit:{tree:{sha:treeSha}}}]:{sha:treeSha,truncated:false,tree:files});};
 const result=await collectUpstreamSnapshot([s],{fetchImpl:mock,observedAt});assert.equal(requests.length,2);assert.ok(requests.every(r=>r.method==='GET'&&r.redirect==='error'&&r.url.startsWith('https://api.github.com/repos/')));assert.ok(requests[1].url.includes(treeSha));assert.equal(result.sources[0].commit,commit);assert.equal(result.sources[0].files[0].kind,'other');assert.equal(result.sources[0].files.at(-1).kind,'missing');
});
test('collector marks truncated trees and failed requests unavailable',async()=>{
 const tree='a'.repeat(40),commit='b'.repeat(40),s=plan[0];
 const truncated=await collectUpstreamSnapshot([s],{observedAt,fetchImpl:async(url)=>Response.json(url.includes('/commits?')?[{sha:commit,commit:{tree:{sha:tree}}}]:{sha:tree,truncated:true,tree:[]})});
 assert.equal(truncated.sources[0].reason,'tree-truncated');assert.deepEqual(truncated.sources[0].files,[]);
 const failed=await collectUpstreamSnapshot([s],{observedAt,fetchImpl:async()=>new Response('',{status:403})});assert.equal(failed.sources[0].reason,'fetch-failed');assert.equal(failed.sources[0].commit,null);
});
