// Metadata-only inventory gate; not import authorization.
export function auditControlInventory(m,intake,coverage){
 const errors=[],fail=(path,reason)=>errors.push({path,reason}),sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
 if(m?.version!==1||m.scope!=='metadata-only-no-import'||!sha(m.baseline)||!Array.isArray(m.groups)||!m.groups.length||!Array.isArray(intake?.sources)||!Array.isArray(coverage?.requirements))return {ok:false,errors:[{path:'$',reason:'invalid inventory inputs'}]};
 const sourceIds=new Set(),validIds=new Set(coverage.requirements.flatMap(r=>r.materialIds??[])),counts={};
 for(const g of m.groups){
  const p=String(g?.sourceId),s=intake.sources.find(x=>x.id===p);
  if(sourceIds.has(p)||!s||s.approved!==false||s.decision==='blocked'||g.repository!==s.url||g.commit!==s.commit||g.license!==s.license||!sha(g.commit)||!Array.isArray(g.items)||!g.items.length){fail(p,'unknown, duplicate, blocked or drifting source');continue;}
  sourceIds.add(p);const names=new Set(),paths=new Set();
  for(const x of g.items){
   const key=p+'/'+x?.name;
   if(!x||typeof x.name!=='string'||!/^[a-z0-9-]+$/.test(x.name)||names.has(x.name)||typeof x.path!=='string'||paths.has(x.path)||!sha(x.blob)||x.path.split('/').some(y=>!y||y==='.'||y==='..')||typeof x.reason!=='string'||!x.reason.trim()||!Array.isArray(x.existingIds)){fail(key,'invalid or duplicate pinned item');continue;}
   names.add(x.name);paths.add(x.path);
   if(!['reuse-review','candidate-overlap','helper-only','gap-review','review'].includes(x.decision)||Object.hasOwn(x,'approved')||Object.hasOwn(x,'productionPromotion'))fail(key,'inventory never approves code');
   if(x.decision==='reuse-review'?!x.existingIds.length||x.existingIds.some(id=>!validIds.has(id)):x.existingIds.length!==0)fail(key,'invalid native material mapping');
   if(x.decision==='candidate-overlap'?(typeof x.overlapPreset!=='string'||!x.overlapPreset):Object.hasOwn(x,'overlapPreset'))fail(key,'invalid overlap mapping');
   counts[x.decision]=(counts[x.decision]??0)+1;
  }
 }
 return {ok:errors.length===0,errors,counts};
}
