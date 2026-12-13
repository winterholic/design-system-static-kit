// Metadata-only discovery gate. This is not the platform license contract or import approval.
export function auditIntake(m) {
  const errors=[],fail=(path,reason)=>errors.push({path,reason}),sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==="string"&&/^[a-z0-9][a-z0-9-]*$/.test(x),path=x=>typeof x==="string"&&x.length>0&&!x.startsWith("/")&&!x.includes("\\")&&!x.split("/").some(p=>!p||p==="."||p==="..")&&!/[\x00-\x1f]/.test(x),url=x=>typeof x==="string"&&/^https:\/\/[^/\s]+(?:\/[^\s]*)?$/.test(x);
  if(!m||m.version!==1||!sha(m.baseline)) return {ok:false,errors:[{path:"$",reason:"invalid version or baseline"}]};
  for(const k of ["sources","queue","packages","extraEvidence"])if(!Array.isArray(m[k]))fail(k,"array required");
  if(errors.length)return {ok:false,errors};
  const ids=new Set(),urls=new Set(),src=new Map();
  for(const k of ["sources","queue"])m[k].forEach((s,i)=>{
    const p=k+"["+i+"]";if(!s||typeof s!=="object"){fail(p,"record required");return;}
    if(!id(s.id)||ids.has(s.id))fail(p+".id","invalid or duplicate");else ids.add(s.id);
    if(!url(s.url)||urls.has(s.url.toLowerCase().replace(/\/$/,"")))fail(p+".url","invalid or duplicate");else urls.add(s.url.toLowerCase().replace(/\/$/,""));
    if(s.approved!==false)fail(p+".approved","intake never approves imports");
    if(k==="queue"){if(!["unreviewed","reference-only"].includes(s.decision))fail(p+".decision","queue is not a rights review");if("commit" in s||"license" in s)fail(p,"move verified evidence to sources");return;}
    src.set(s.id,s);
    if(!sha(s.commit)||!path(s.licenseEvidence?.path)||!sha(s.licenseEvidence?.blob))fail(p,"immutable evidence required");
    if(!["MIT","Apache-2.0","LicenseRef-MIT-Commons-Clause"].includes(s.license))fail(p+".license","unsupported observation");
    const allowed={MIT:["file-review","mixed-review","blocked"],"Apache-2.0":["contract-pending","blocked"],"LicenseRef-MIT-Commons-Clause":["blocked"]};
    if(!allowed[s.license]?.includes(s.decision))fail(p+".decision","fail-closed rights decision");
  });
  const keys=new Set();
  for(const k of ["packages","extraEvidence"])m[k].forEach((s,i)=>{
    const p=k+"["+i+"]";if(!s||typeof s!=="object"){fail(p,"record required");return;}
    const parent=src.get(s.sourceId); if(!parent)fail(p+".sourceId","unknown observed source");
    if(!path(s.path)||!sha(s.blob))fail(p,"invalid evidence path/blob");
    const key=s.sourceId+"/"+s.path;if(keys.has(key))fail(p,"duplicate evidence path");keys.add(key);
    if(k==="packages"){
      if(s.approved!==false||typeof s.name!=="string"||!s.name||typeof s.version!=="string"||!s.version||s.license!==parent?.license||parent?.decision==="blocked")fail(p,"package requires matching observed license; no approval");
    }else if(!["blocked","file-review","contract-pending"].includes(s.decision)||typeof s.scope!=="string"||!s.scope.trim())fail(p,"invalid scoped decision");
  });
  return {ok:errors.length===0,errors,counts:{observed:m.sources.length,queued:m.queue.length,packages:m.packages.length,approved:0,blocked:m.sources.filter(s=>s?.decision==="blocked").length}};
}
