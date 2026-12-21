import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSourceJoin,assertNotice,auditCases,runNoticeCase,buildPromotionPacket,rightsInputs} from '../scripts/external-materials/promotion-rights-audit.mjs';
const input=auditCases();
test('all scoped sources and exports are covered',()=>{
 assert.equal(input.sources.length,35);assert.equal(input.sources.filter(s=>s.allowlistEligible).length,34);assert.equal(input.cases.length,150);
 assert.deepEqual(input.cases.reduce((o,c)=>(o[c.kind]=(o[c.kind]??0)+1,o),{}),{isolated:70,'registered-extension':36,'task-page':44});
});
test('source join rejects fake approval, path/revision drift, duplicate and unreviewed closure',()=>{
 const x=rightsInputs();
 for(const mutate of [(p,m,g)=>p.records[0].productionPromotion=true,(p,m,g)=>p.records[0].license='Apache-2.0',(p,m,g)=>m.sources[0].revision='main',(p,m,g)=>m.sources[0].files[0].blob='0'.repeat(40),(p,m,g)=>m.sources[0].runtimeDependencies.push('unreviewed'),(p,m,g)=>p.records[0].sourceId=p.records[1].sourceId,(p,m,g)=>g[0].noticeTexts=null,(p,m,g)=>p.records.pop()]){
  const p=structuredClone(x.q.promotion),m=structuredClone(x.manifest),g=structuredClone(x.generated);mutate(p,m,g);assert.throws(()=>auditSourceJoin(p,m,g),/PROMOTION_AUDIT/);
 }
 assert.throws(()=>assertNotice({html:'',standalone:'',provenance:[],noticeText:''},input.sources[0].sourceId),/PROMOTION_AUDIT/);
});
const observations=[];
for(const c of input.cases)test('rights export '+c.kind+' '+c.key+' '+(c.task??'')+' '+c.mode,()=>observations.push(runNoticeCase(c)));
test('derive all 44 material gate records, retain compositions, no auto-promotion',()=>{
 const packet=buildPromotionPacket({...input,observations});
 assert.deepEqual(packet.summary,{catalogEntries:46,materials:44,compositions:2,sourceRecords:35,mit:34,apacheBlocked:1,noticeCases:150,productionPromoted:0});
 for(const r of packet.rows){assert.equal(r.productionPromotion,false);if(r.gates){assert.equal(Object.keys(r.gates).length,18);assert.ok(r.blockers.includes('human-review'));}}
 assert.ok(packet.rows.find(r=>r.key==='external:gesture').blockers.includes('license-contract-decision'));
 assert.equal(packet.verifiedCandidateEvidence.registeredExtensionSamples,1104);
 assert.equal(packet.verifiedCandidateEvidence.verifiedTaskMaterials,44);
 assert.ok(packet.rows.filter(r=>r.gates).every(r=>r.remainingCandidateTaskGap===false));
 assert.equal(packet.rows.find(r=>r.key==='native:text-morph').candidateEvidence.taskEvidence.length,2);
 assert.equal(packet.rows.find(r=>r.key==='external:gesture').candidateEvidence.performanceEvidence[0].measured,48);
 assert.equal(packet.rows.find(r=>r.key==='external:gesture').remainingCandidateTaskGap,false);
 assert.throws(()=>buildPromotionPacket({...input,observations:observations.slice(1)}),/incomplete notice audit/);
 assert.throws(()=>buildPromotionPacket({...input,observations:[...observations,observations[0]]}),/invalid notice observation/);
});
