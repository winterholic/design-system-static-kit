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

export function repeatedSchedule(cases,repeats=3){
 if(!Number.isInteger(repeats)||repeats<3||repeats>5||repeats%2===0||new Set(cases.map(c=>c.key)).size!==cases.length)throw Error('Invalid repeat plan');
 const groups=new Map();
 for(const c of cases){const key=[c.mode,c.width,c.motion].join('--');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(c);}
 const plan=[];
 for(let round=0;round<repeats;round++)for(const group of (round%2?[...groups.values()].reverse():[...groups.values()])){
  const base=group.filter(c=>c.preset===null),others=group.filter(c=>c.preset!==null);
  if(base.length!==1||!others.length)throw Error('Missing matched baseline/candidates');
  const offset=round%others.length,rotated=[...others.slice(offset),...others.slice(0,offset)];
  for(const c of (round%2?[...rotated.reverse(),...base]:[...base,...rotated]))plan.push({...c,round});
 }
 return plan;
}

export function aggregateRepeated(cases,samples,repeats=3){
 const expected=repeatedSchedule(cases,repeats),byKey=new Map(),errors=[],rows=[],paired=[];
 const keys=new Set(expected.map(c=>c.key+'@'+c.round));
 const numeric=['compileMs','loadMs','frameP95Ms','heapUsedBytes','heapTotalBytes','domDocuments','domNodesCDP','jsEventListeners','domNodes','canvasCount','iframeCount','overflowPx','activeAnimations','htmlBytes','gzipBytes','cssBytes','scriptBytes'];
 const staticFields=['sha256','htmlBytes','gzipBytes','cssBytes','scriptBytes'];
 const med=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
 const valid=s=>s?.status==='measured'&&s.replay===true&&typeof s.sha256==='string'&&/^[0-9a-f]{64}$/.test(s.sha256)&&numeric.every(k=>Number.isFinite(s[k])&&s[k]>=0)&&s.heapTotalBytes>=s.heapUsedBytes&&Array.isArray(s.requests)&&Array.isArray(s.runtimeErrors)&&Array.isArray(s.frameSamplesMs)&&s.frameSamplesMs.length===12&&s.frameSamplesMs.every(n=>Number.isFinite(n)&&n>=0);
 for(const s of samples){const key=s?.key+'@'+s?.round;if(!Number.isInteger(s?.round)||!keys.has(key)||byKey.has(key)){errors.push('Unexpected/duplicate sample: '+key);continue;}byKey.set(key,s);}
 for(const c of cases){
  const group=Array.from({length:repeats},(_,round)=>byKey.get(c.key+'@'+round));
  if(!group.every(valid)){errors.push('Missing/invalid repeat: '+c.key);continue;}
  if(staticFields.some(k=>group.some(x=>x[k]!==group[0][k]))){errors.push('Repeat output drift: '+c.key);continue;}
  const row={...c,status:'measured',replay:true,sha256:group[0].sha256,requests:group.flatMap(x=>x.requests),runtimeErrors:group.flatMap(x=>x.runtimeErrors)};
  for(const k of numeric)row[k]=['overflowPx','activeAnimations','canvasCount','iframeCount'].includes(k)?Math.max(...group.map(s=>s[k])):med(group.map(s=>s[k]));
  rows.push(row);
  if(c.preset!==null){
   const baseline=Array.from({length:repeats},(_,round)=>byKey.get(['baseline',c.mode,c.width,c.motion].join('--')+'@'+round));
   if(!baseline.every(valid)){errors.push('Invalid paired baseline: '+c.key);continue;}
   const metrics=['compileMs','loadMs','frameP95Ms','heapUsedBytes','domNodesCDP','jsEventListeners'];
   paired.push({key:c.key,preset:c.preset,medianPairedDelta:Object.fromEntries(metrics.map(k=>[k,med(group.map((s,i)=>s[k]-baseline[i][k]))])),rounds:group.map((s,i)=>({round:i,delta:Object.fromEntries(metrics.map(k=>[k,s[k]-baseline[i][k]]))}))});
  }
 }
 return {complete:errors.length===0,errors,expectedSamples:expected.length,measuredSamples:expected.filter(c=>valid(byKey.get(c.key+'@'+c.round))).length,rows,paired};
}
