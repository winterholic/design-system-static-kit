import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export function compareReports(before,after){
 const key=r=>r.id+':'+r.mode,old=new Map(before.rows.map(r=>[key(r),r])),fresh=new Map(after.rows.map(r=>[key(r),r]));
 if(old.size!==fresh.size||[...old.keys()].some(k=>!fresh.has(k)))throw Error('Audit coverage mismatch');
 const findings=r=>(r.widths??[]).flatMap(w=>(w.scan.findings??[]).filter(f=>!f.exempt&&f.severity!=='info').map(f=>({width:w.width,code:f.code,role:f.role,locator:f.locator,text:f.text,severity:f.severity,evidence:f.evidence})));
 const signature=f=>JSON.stringify([f.width,f.code,f.role,f.locator,f.text,f.severity]);
 const counts={},regressions=[],resolved=[],statusChanges=[],worsened=[];
 for(const [k,a] of old){const b=fresh.get(k);if(a.status!==b.status)statusChanges.push({key:k,before:a.status,after:b.status});
  const aa=findings(a),bb=findings(b),as=new Set(aa.map(signature)),bs=new Set(bb.map(signature));
  for(const [phase,list] of [['before',aa],['after',bb]])for(const f of list){const id=f.width+':'+f.severity+':'+f.code;const v=counts[id]??={before:0,after:0};v[phase]++;}
  for(const f of aa)if(!bs.has(signature(f)))resolved.push({key:k,...f});
  for(const f of bb)if(!as.has(signature(f)))regressions.push({key:k,...f});
  // Same locator/code may conceal larger visual damage. Compare the crop evidence,
  // not merely whether the warning key exists. One percentage point allows rounding.
  const prior=new Map(aa.map(f=>[signature(f),f]));
  for(const f of bb){const p=prior.get(signature(f));if(!p||f.code!=='SVG_SLICE_CROP')continue;
   const a=p.evidence?.cropPercent,b=f.evidence?.cropPercent;
   if(Number.isFinite(a)&&Number.isFinite(b)&&b-a>1)worsened.push({key:k,width:f.width,code:f.code,locator:f.locator,before:a,after:b,delta:Math.round((b-a)*10)/10});
  }
 }
 return {version:1,sourceSha:after.sourceSha,baseline:before.summary.totals,candidate:after.summary.totals,counts,resolved,regressions,worsened,statusChanges,humanReview:'pending',promotion:'not-approved'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href&&process.argv[2]){
 const root=resolve(process.argv[2]),read=p=>JSON.parse(readFileSync(resolve(root,p,'report.json'),'utf8'));
 const r=compareReports(read('baseline'),read('candidate'));
 writeFileSync(resolve(root,'comparison.json'),JSON.stringify(r,null,2)+'\n');
 console.log('QUALITY_COMPARISON '+JSON.stringify({baseline:r.baseline,candidate:r.candidate,counts:r.counts,resolved:r.resolved.length,regressions:r.regressions.length,worsened:r.worsened,statusChanges:r.statusChanges}));
 if(r.regressions.length||r.worsened.length||r.statusChanges.length||r.candidate.layoutErrors>0||r.candidate.runtimeErrors>0)process.exitCode=1;
}
