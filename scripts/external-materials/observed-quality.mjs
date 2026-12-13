// Validate a compact historical observation index; not a production acceptance gate.
export function checkObservedQuality(e,presetIds,lifecycleKeys){
 const errors=[],fail=m=>errors.push(m),int=(n)=>Number.isSafeInteger(n),finite=n=>typeof n==='number'&&Number.isFinite(n);
 const sameSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&a.every(x=>b.includes(x));
 const observation=(r,label)=>{if(!r||r.reportVersion!==2||!int(r.run)||r.run<=0||!int(r.artifact)||r.artifact<=0||typeof r.sourceSha!=='string'||!/^[a-f0-9]{40}$/.test(r.sourceSha)||typeof r.reportSha256!=='string'||!/^[a-f0-9]{64}$/.test(r.reportSha256))fail('Invalid observation identity: '+label);};
 if(e?.version!==1||e.scope!=='historical-isolated-candidate-observations'||e.productionPromotion!==false||e.review!=='pending')fail('Invalid evidence scope or approval');
 const p=e?.performance,l=e?.retention;
 observation(p,'performance');observation(l,'retention');
 if(!p||p.repeats!==3||p.baselineConditions!==8||p.candidateConditions!==presetIds.length*8||p.samples!==(p.candidateConditions+p.baselineConditions)*p.repeats||!int(p.findings)||p.findings<0||!Array.isArray(p.rows)||!sameSet(p.rows.map(r=>r.id),presetIds))fail('Incomplete performance coverage');
 else for(const r of p.rows){
  if(r.conditions!==8||!['compileMs','loadMs','frameP95Ms','heapUsedBytes','domNodesCDP','jsEventListeners'].every(k=>finite(r.medianPairedDelta?.[k]))||!['htmlBytes','gzipBytes'].every(k=>int(r.medianBytesFloored?.[k])&&r.medianBytesFloored[k]>0)||r.medianBytesFloored.gzipBytes>r.medianBytesFloored.htmlBytes||!finite(r.maxOverflowPx)||r.maxOverflowPx<0)fail('Invalid performance row: '+r.id);
 }
 if(!l||l.cases!==lifecycleKeys.length||l.lanes!==l.cases*3||l.checkpoint!==40||l.measuredCycles!==l.lanes*l.checkpoint||l.originalActiveCycles!==l.cases*20||l.warmupPerLane!==3||!Array.isArray(l.rows)||!sameSet(l.rows.map(r=>r.key),lifecycleKeys))fail('Incomplete retention coverage');
 else for(const r of l.rows){
  const h=r.heapDeltaBytes;
  if(!h||!['empty','inactive','active','activeMinusEmpty','activeMinusInactive'].every(k=>int(h[k]))||h.activeMinusEmpty!==h.active-h.empty||h.activeMinusInactive!==h.active-h.inactive||!['empty','inactive','active'].every(k=>['documents','nodes','jsEventListeners'].every(m=>int(r.laneCounterDelta?.[k]?.[m]))))fail('Invalid retention row: '+r.key);
 }
 return {ok:errors.length===0,errors,productionPromotion:false};
}
