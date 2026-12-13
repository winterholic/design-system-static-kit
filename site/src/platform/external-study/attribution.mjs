import {STUDY_RIGHTS} from './rights-data.mjs';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function externalStudyAttribution(ids){
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw new TypeError('EXT_ATTRIBUTION_IDS');
 const records=[...ids].sort().map(id=>{const s=STUDY_RIGHTS.find(x=>x.id===id);if(!s)throw new TypeError('EXT_ATTRIBUTION_UNKNOWN');return s;});
 const provenance=records.map(({id,license,repository,revision,files,changes})=>({id,license,repository,revision,files:files.map(x=>({...x})),changes}));
 const text=records.map(s=>[s.id+' ('+s.license+')',s.repository+'/tree/'+s.revision,...s.files.map(f=>f.path+' '+f.blob),s.changes,s.licenseText,...s.noticeTexts].join('\n')).join('\n\n');
 return {provenance,text,html:'<details class="ext-study-notices"><summary>Third-party source and licenses</summary><pre>'+escape(text)+'</pre></details>'};
}
