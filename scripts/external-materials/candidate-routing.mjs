// Review-only routing, never a registry mutation or promotion decision.
export function auditCandidateRoutes(manifest,expected,exists){
 const errors=[],seen=new Set(),counts={},allowed=['reuse-first','extend','new-review','candidate-overlap','composition-only'];
 if(manifest?.version!==1||manifest.scope!=='candidate-routing-review'||manifest.productionPromotion!==false||!/^[a-f0-9]{40}$/.test(manifest.baseline??'')||!Array.isArray(manifest.rows))return {ok:false,errors:['Invalid routing manifest'],counts:{},productionPromotion:false};
 const keys=new Set(expected.map(x=>x.key)),compositions=new Set(expected.filter(x=>x.composition).map(x=>x.key));
 for(const row of manifest.rows){
  if(!row||!keys.has(row.key)||seen.has(row.key)){errors.push('Unknown or duplicate candidate: '+row?.key);continue;}
  seen.add(row.key);
  if(!allowed.includes(row.route)||row.productionPromotion!==false||typeof row.reason!=='string'||row.reason.trim().length<20){errors.push('Invalid route: '+row.key);continue;}
  counts[row.route]=(counts[row.route]??0)+1;
  if((row.route==='composition-only')!==compositions.has(row.key))errors.push('Composition mismatch: '+row.key);
  if(!Array.isArray(row.existingIds)||new Set(row.existingIds).size!==row.existingIds.length||row.existingIds.some(id=>typeof id!=='string'||!exists(id)))errors.push('Unknown or duplicate registered target: '+row.key);
  else if(['reuse-first','extend'].includes(row.route)&&!row.existingIds.length)errors.push('Missing registered target: '+row.key);
  if(!Array.isArray(row.relatedCandidates)||new Set(row.relatedCandidates).size!==row.relatedCandidates.length||row.relatedCandidates.some(k=>!keys.has(k)||k===row.key))errors.push('Invalid related candidate: '+row.key);
  else if(row.route==='candidate-overlap'&&!row.relatedCandidates.length)errors.push('Missing comparison candidate: '+row.key);
 }
 for(const key of keys)if(!seen.has(key))errors.push('Missing candidate: '+key);
 return {ok:errors.length===0,errors,counts,productionPromotion:false};
}
