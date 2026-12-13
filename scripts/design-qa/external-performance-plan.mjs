// Closed, deterministic measurement matrix and evidence checks. No automatic promotion.
export function performanceCases(presets){
 if(!Array.isArray(presets)||!presets.length||new Set(presets).size!==presets.length||presets.some(x=>typeof x!=='string'||!/^[a-z0-9-]+$/.test(x)))throw Error('Invalid preset IDs');
 return [null,...presets].flatMap(preset=>['light','dark'].flatMap(mode=>[390,1280].flatMap(width=>['reduce','no-preference'].map(motion=>({key:[preset??'baseline',mode,width,motion].join('--'),preset,mode,width,motion})))));
}

export function percentile(values,q){
 if(!Array.isArray(values)||!values.length||values.some(x=>!Number.isFinite(x)||x<0)||!Number.isFinite(q)||q<0||q>1)return null;
 const a=[...values].sort((x,y)=>x-y);return a[Math.max(0,Math.ceil(q*a.length)-1)];
}

export function summarizePerformance(cases,rows){
 const expected=new Set(cases.map(c=>c.key)),seen=new Map(),errors=[];
 for(const row of rows){if(!row||!expected.has(row.key)||seen.has(row.key)){errors.push('unexpected or duplicate row: '+row?.key);continue;}seen.set(row.key,row);}
 const metrics=['domNodes','canvasCount','iframeCount','overflowPx','activeAnimations','frameP95Ms','loadMs','htmlBytes','gzipBytes','compileMs'];
 const valid=r=>r?.status==='measured'&&r.replay===true&&Array.isArray(r.requests)&&Array.isArray(r.runtimeErrors)&&metrics.every(k=>Number.isFinite(r[k])&&r[k]>=0);
 const deltas=[],findings=[];
 for(const c of cases){
  const r=seen.get(c.key);
  if(!valid(r)){errors.push('missing or invalid measurement: '+c.key);continue;}
  if(r.requests.length||r.runtimeErrors.length)findings.push({key:c.key,kind:'runtime-boundary',requests:r.requests.length,errors:r.runtimeErrors.length});
  if(r.overflowPx>1)findings.push({key:c.key,kind:'horizontal-overflow',value:r.overflowPx});
  if(c.motion==='reduce'&&r.activeAnimations>0)findings.push({key:c.key,kind:'reduced-motion-active-animation',value:r.activeAnimations});
  if(c.preset!==null){
   const baseline=seen.get(['baseline',c.mode,c.width,c.motion].join('--'));
   if(!valid(baseline)){errors.push('missing baseline: '+c.key);continue;}
   const delta=Object.fromEntries(metrics.map(k=>[k,r[k]-baseline[k]]));
   deltas.push({key:c.key,preset:c.preset,delta});
  }
 }
 return {complete:errors.length===0,errors,expected:cases.length,measured:cases.filter(c=>valid(seen.get(c.key))).length,baselineCases:cases.filter(c=>c.preset===null).length,candidateCases:cases.filter(c=>c.preset!==null).length,findings,deltas,productionPromotion:false};
}
