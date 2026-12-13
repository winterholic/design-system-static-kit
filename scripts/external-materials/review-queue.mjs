// Derived review queue: joins existing observations without changing registry or approval.
export function buildReviewQueue({routing,promotion,quality,domains,boards}){
 const errors=[],fail=m=>errors.push(m);
 function index(rows,key,label){
  const out=new Map();
  if(!Array.isArray(rows)){fail('Missing '+label);return out;}
  for(const r of rows){const k=r?.[key];if(typeof k!=='string'||!k||out.has(k)){fail('Invalid or duplicate '+label+' key: '+k);continue;}out.set(k,r);}
  return out;
 }
 const routes=index(routing?.rows,'key','routes'),rights=index(promotion?.records,'id','rights'),perf=index(quality?.performance?.rows,'id','performance');
 const domainIndex=index(domains,'id','domain'),boardIndex=index(boards,'id','board');
 if(routing?.productionPromotion!==false||quality?.productionPromotion!==false||quality?.review!=='pending'||promotion?.scope!=='candidate-evidence-only')fail('Invalid observation or review scope');
 const external=new Set([...routes.keys()].filter(k=>k.startsWith('external:')).map(k=>k.slice(9)));
 const native=new Set([...routes.values()].filter(r=>r.key.startsWith('native:')&&r.route!=='composition-only').map(r=>r.key.slice(7)));
 for(const [label,items] of [['rights',rights],['performance',perf]]) {
  for(const id of external)if(!items.has(id))fail('Missing '+label+': '+id);
  for(const id of items.keys())if(!external.has(id))fail('Unknown '+label+': '+id);
 }
 function placements(recipes,allowed,items,label){
  const found=new Map();
  for(const [id,r] of recipes){
   const list=items(r);
   if(!Array.isArray(list)||!list.length||new Set(list).size!==list.length){fail('Invalid '+label+' placements: '+id);continue;}
   for(const p of list){if(!allowed.has(p)){fail('Unknown '+label+' material: '+p);continue;}
    if(!found.has(p))found.set(p,[]);found.get(p).push(id);
   }
  }
  return found;
 }
 const externalTasks=placements(domainIndex,external,r=>r.materials,'external domain');
 const nativeTasks=placements(boardIndex,native,r=>Array.isArray(r.items)?r.items.map(i=>i?.preset):null,'native board');
 const rows=[];
 for(const [key,r] of routes){
  if(r.productionPromotion!==false){fail('Unexpected promotion: '+key);continue;}
  const isExternal=key.startsWith('external:'),isNative=key.startsWith('native:');
  if(!isExternal&&!isNative){fail('Unknown candidate namespace: '+key);continue;}
  const id=key.slice(isExternal?9:7),composition=r.route==='composition-only';
  const right=isExternal?rights.get(id):null,measurement=isExternal?perf.get(id):null;
  if(isExternal&&(!right||right.productionPromotion!==false||right.rightsScope!=='isolated-study-only'||right.stage!=='isolated-candidate'||!Array.isArray(right.blockers)))fail('Invalid rights scope: '+id);
  if(isExternal&&measurement&&(!Number.isFinite(measurement.medianPairedDelta?.loadMs)||!Number.isFinite(measurement.medianPairedDelta?.heapUsedBytes)))fail('Invalid measurement: '+id);
  const taskIds=(isExternal?externalTasks:nativeTasks).get(id)??[];
  const gaps=composition?['composition-review']:['human-review','official-registry-integration','exact-integration-evidence'];
  if(!composition){
   if(isExternal){gaps.push('production-rights-closure');if(right?.license!=='MIT')gaps.push('production-license-contract-review');}
   else gaps.push('independent-implementation-review','performance-observation-missing');
   if(taskIds.length<2)gaps.push('two-distinct-task-fixtures-missing');
  }
  rows.push({key,route:r.route,existingIds:r.existingIds,relatedCandidates:r.relatedCandidates,composition,
   rights:isExternal?{license:right?.license??null,scope:right?.rightsScope??null}:null,
   historicalPerformance:measurement?{sourceSha:quality.performance.sourceSha,run:quality.performance.run,conditions:measurement.conditions,medianLoadDeltaMs:measurement.medianPairedDelta?.loadMs,medianHeapDeltaBytes:measurement.medianPairedDelta?.heapUsedBytes}:null,
   syntheticTaskIds:[...taskIds].sort(),gaps,productionPromotion:false});
 }
 rows.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 const materials=rows.filter(r=>!r.composition),count=(list,p)=>list.filter(p).length;
 const summary={catalogEntries:rows.length,materials:materials.length,compositions:rows.length-materials.length,external:count(materials,r=>r.key.startsWith('external:')),native:count(materials,r=>r.key.startsWith('native:')),historicalPerformance:count(materials,r=>r.historicalPerformance!==null),twoSyntheticTasks:count(materials,r=>r.syntheticTaskIds.length>=2),withoutSyntheticTask:count(materials,r=>r.syntheticTaskIds.length===0),productionPromoted:0};
 return {ok:errors.length===0,errors,scope:'derived-review-only',productionPromotion:false,summary,rows};
}
