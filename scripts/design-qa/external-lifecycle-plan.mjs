// Closed activation contract for representative CSS, WAAPI and interval runtimes.
export const LIFECYCLE_CASES=Object.freeze([
 {preset:'border-beam',kind:'animation',trigger:'#ext-study-toggle',toggle:true},
 {preset:'aurora-text',kind:'animation',trigger:'#ext-creative-motion',toggle:true},
 {preset:'gesture',kind:'animation',trigger:'#ext-release',slider:'#ext-overshoot',pagehide:true},
 {preset:'number-ticker',kind:'interval',trigger:'#ext-next-replay',pagehide:true},
 {preset:'terminal',kind:'interval',trigger:'#ext-work-replay',pagehide:true},
 {preset:'animated-list',kind:'interval',trigger:'#ext-work-replay',pagehide:true},
].map(Object.freeze));
export const lifecycleMatrix=()=>LIFECYCLE_CASES.flatMap(c=>['light','dark'].map(mode=>({...c,mode,key:c.preset+'--'+mode})));
export const MOUNT_CYCLES=20;
export function summarizeLifecycle(cases,rows){
 const expected=new Set(cases.map(c=>c.key)),seen=new Set(),errors=[];
 for(const r of rows){
  if(!r||!expected.has(r.key)||seen.has(r.key)){errors.push('Unknown or duplicate case: '+r?.key);continue;}
  seen.add(r.key);const c=cases.find(c=>c.key===r.key);
  if(r.status!=='measured'||r.normalActivated!==true||r.reducedInitiallyIdle!==true||r.reducedAfterActivationIdle!==true||(c.pagehide&&r.pagehideIdle!==true)||!Array.isArray(r.cycles)||r.cycles.length!==MOUNT_CYCLES||r.cycles.some((v,i)=>v.index!==i+1||v.activated!==true||v.detached!==true)||!Array.isArray(r.requests)||r.requests.length||!Array.isArray(r.runtimeErrors)||r.runtimeErrors.length)errors.push('Incomplete or failed lifecycle: '+r.key);
 }
 for(const key of expected)if(!seen.has(key))errors.push('Missing case: '+key);
 return {ok:errors.length===0,errors,expected:cases.length,measured:rows.filter(r=>r.status==='measured').length,expectedCycles:cases.length*MOUNT_CYCLES,completedCycles:rows.reduce((n,r)=>n+(r.cycles??[]).filter(c=>c.activated&&c.detached).length,0),productionPromotion:false};
}
