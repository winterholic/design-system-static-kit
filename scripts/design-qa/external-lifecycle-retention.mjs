// Matched retention trajectory comparisons; diagnostics, not a leak classifier.
export function retentionSummary(lanes){
 const checkpoints=[0,1,5,20,40],kinds=['empty','inactive','active'],metrics=['documents','nodes','jsEventListeners','usedSize','totalSize'];
 const errors=[],found=new Map();
 if(!Array.isArray(lanes))return {complete:false,errors:['Missing retention lanes'],comparisons:[]};
 for(const lane of lanes){
  if(!lane||!kinds.includes(lane.kind)||found.has(lane.kind)){errors.push('Invalid or duplicate retention lane');continue;}
  found.set(lane.kind,lane);
  if(lane.warmup!==3||lane.cycles!==40||!Array.isArray(lane.samples)||lane.samples.length!==checkpoints.length||lane.samples.some((s,i)=>s.cycle!==checkpoints[i]||!s.counters||metrics.some(k=>!Number.isFinite(s.counters[k])||s.counters[k]<0)||s.counters.totalSize<s.counters.usedSize))errors.push('Incomplete or invalid retention lane: '+lane.kind);
 }
 for(const kind of kinds)if(!found.has(kind))errors.push('Missing retention lane: '+kind);
 if(errors.length)return {complete:false,errors,comparisons:[]};
 const comparisons=checkpoints.map((cycle,i)=>{
  const delta=kind=>Object.fromEntries(metrics.map(k=>[k,found.get(kind).samples[i].counters[k]-found.get(kind).samples[0].counters[k]]));
  const empty=delta('empty'),inactive=delta('inactive'),active=delta('active');
  return {cycle,empty,inactive,active,inactiveMinusEmpty:Object.fromEntries(metrics.map(k=>[k,inactive[k]-empty[k]])),activeMinusInactive:Object.fromEntries(metrics.map(k=>[k,active[k]-inactive[k]]))};
 });
 return {complete:true,errors:[],comparisons};
}
