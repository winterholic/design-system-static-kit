// Metadata-only, deterministic drift comparison. Never authorizes imports or mutates pins.
export function buildDriftPlan(intake,rights){
 const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
 const path=x=>typeof x==='string'&&x.length>0&&!x.startsWith('/')&&!/[\x00-\x1f\\]/.test(x)&&x.split('/').every(s=>s&&s!=='.'&&s!=='..');
 if(intake?.version!==1||!Array.isArray(intake.sources)||!Array.isArray(intake.packages)||!Array.isArray(intake.extraEvidence)||rights?.version!==1||rights.scope!=='isolated-study-only'||!Array.isArray(rights.sources))throw Error('Invalid pinned manifests');
 const byId=new Map(),byRepo=new Map();
 function add(s,p,blob,role){
  if(!s||!path(p)||!sha(blob))throw Error('Invalid tracked path or blob');
  const prev=s.paths.get(p);
  if(prev&&prev.blob!==blob)throw Error('Conflicting pinned blob for '+s.id+'/'+p);
  if(prev){if(!prev.roles.includes(role))prev.roles.push(role);}else s.paths.set(p,{path:p,blob,roles:[role]});
 }
 for(const x of intake.sources){
  if(!x||!/^[a-z0-9][a-z0-9-]*$/.test(x.id)||!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(x.url)||!sha(x.commit)||x.approved!==false||byId.has(x.id)||byRepo.has(x.url.toLowerCase()))throw Error('Invalid or duplicate pinned source');
  const s={id:x.id,repository:x.url,commit:x.commit,decision:x.decision,paths:new Map()};
  byId.set(s.id,s);byRepo.set(s.repository.toLowerCase(),s);add(s,x.licenseEvidence?.path,x.licenseEvidence?.blob,'license');
 }
 for(const x of intake.packages)add(byId.get(x.sourceId),x.path,x.blob,'package');
 for(const x of intake.extraEvidence)add(byId.get(x.sourceId),x.path,x.blob,'scoped-evidence');
 for(const x of rights.sources){
  const s=byRepo.get(x.repository.toLowerCase());
  if(!s||s.commit!==x.revision||s.decision==='blocked'||!Array.isArray(x.files)||!x.files.length||!Array.isArray(x.noticeFiles))throw Error('Unpinned or blocked scoped rights source');
  add(s,x.licenseFile?.upstreamPath,x.licenseFile?.blob,'license');
  for(const n of x.noticeFiles)add(s,n.upstreamPath,n.blob,'notice');
  for(const f of x.files)add(s,f.upstreamPath,f.blob,'source');
 }
 return [...byId.values()].map(s=>({...s,paths:[...s.paths.values()].map(p=>({...p,roles:p.roles.sort()})).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)}));
}

export function auditUpstreamDrift(plan,snapshot){
 const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
 const errors=[],fail=(path,reason)=>errors.push({path,reason}),rows=[];
 const counts={sources:plan.length,unchanged:0,revisionOnly:0,sourceDrift:0,rightsDrift:0,unavailable:0,blocked:0};
 if(snapshot?.version!==1||snapshot.scope!=='upstream-drift-observation'||typeof snapshot.observedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(snapshot.observedAt)||!Number.isFinite(Date.parse(snapshot.observedAt))||!Array.isArray(snapshot.sources))return {ok:false,errors:[{path:'snapshot',reason:'Invalid observation schema'}]};
 const observed=new Map(),known=new Set(plan.map(s=>s.id));
 for(const [i,s] of snapshot.sources.entries()){
  if(!s||!known.has(s.id)||observed.has(s.id)){fail('sources.'+i,'Unknown or duplicate source');continue;}
  observed.set(s.id,s);
 }
 for(const s of plan){
  const o=observed.get(s.id),p='sources.'+s.id,blocked=s.decision==='blocked';
  if(blocked)counts.blocked++;
  if(!o||o.repository!==s.repository){fail(p,'Missing or mismatched source observation');continue;}
  if(o.status==='unavailable'){
   if((o.commit!==null&&!sha(o.commit))||!['fetch-failed','tree-truncated','invalid-response'].includes(o.reason)||!Array.isArray(o.files)||o.files.length){fail(p,'Invalid unavailable observation');continue;}
   counts.unavailable++;rows.push({id:s.id,status:'unavailable',blocked,pinnedCommit:s.commit,observedCommit:o.commit,reason:o.reason,changes:[],approval:false});continue;
  }
  if(o.status!=='observed'||!sha(o.commit)||!Array.isArray(o.files)){fail(p,'Invalid observed source');continue;}
  const expected=new Map(s.paths.map(x=>[x.path,x])),seen=new Map(),changes=[];
  for(const f of o.files){
   if(!f||!expected.has(f.path)||seen.has(f.path)||!['blob','missing','other'].includes(f.kind)||(f.kind==='blob'?!sha(f.blob):f.blob!==null)){fail(p,'Invalid, unexpected or duplicate file evidence');continue;}
   seen.set(f.path,f);
  }
  for(const x of s.paths){
   const f=seen.get(x.path);
   if(!f){fail(p+'/'+x.path,'Missing file observation');continue;}
   if(f.kind!=='blob'||f.blob!==x.blob)changes.push({path:x.path,roles:x.roles,pinnedBlob:x.blob,observedBlob:f.blob,kind:f.kind==='blob'?'modified':f.kind});
  }
  if(o.commit===s.commit&&changes.length){fail(p,'Same immutable commit has different file evidence');continue;}
  const status=changes.some(x=>x.roles.some(r=>r==='license'||r==='notice'||r==='package'||r==='scoped-evidence'))?'rightsDrift':changes.length?'sourceDrift':o.commit!==s.commit?'revisionOnly':'unchanged';
  counts[status]++;
  rows.push({id:s.id,status,blocked,pinnedCommit:s.commit,observedCommit:o.commit,changes,approval:false});
 }
 return {ok:errors.length===0,errors,scope:'read-only-review-required',counts,rows,reviewRequired:counts.revisionOnly+counts.sourceDrift+counts.rightsDrift+counts.unavailable>0,productionPromotion:false};
}
