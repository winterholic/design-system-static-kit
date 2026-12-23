import {API_WORKSPACE_PRESETS,IDE_WORKSPACE_PRESET} from './workspace-presets.mjs';
import {DOMAIN_PAGE_SCENARIOS,domainPageRequest} from './domain-page-scenarios.mjs';
import {singlePlacementCandidates} from './material-library.mjs';

export const PAGE_COMPOSITION_PRESETS=Object.freeze([
 {id:'api-success',label:'API 요청 추적 · 성공',request:API_WORKSPACE_PRESETS.success},
 {id:'api-timeout',label:'API 요청 추적 · 시간 초과',request:API_WORKSPACE_PRESETS.timeout},
 {id:'api-pending',label:'API 요청 추적 · 대기',request:API_WORKSPACE_PRESETS.pending},
 {id:'ide',label:'개발 작업대',request:IDE_WORKSPACE_PRESET},
 ...DOMAIN_PAGE_SCENARIOS.flatMap(scenario=>['normal','edge'].map(state=>({id:scenario.id+'-'+state,label:scenario.label+' · '+(state==='normal'?'정상':'예외'),request:domainPageRequest({scenario,state,mode:'light',device:1280})}))),
]);
export const PAGE_COMPOSITION_INCLUDE=Object.freeze(['standalone','blueprint','css','tokens','manifest']);
export const MAX_PAGE_COMPOSITION_BYTES=96*1024;
export const MAX_PAGE_COMPOSITION_ITEMS=12;
/** @param {URLSearchParams} query */
export function pageCompositionSelection(query){
 if([...query.keys()].some(k=>k!=='preset')||query.getAll('preset').length>1)return null;
 return PAGE_COMPOSITION_PRESETS.find(p=>p.id===(query.get('preset')??'api-success'))??null;
}
/** @param {typeof PAGE_COMPOSITION_PRESETS[number]} preset */
export function pageCompositionRequest(preset){return structuredClone({...preset.request,candidates:1});}
/** @param {import('./types').AssembleRequest} base @param {import('./types').PurposeFamily[]} families */
export function pageCompositionChoices(base,families){
 return families.flatMap(family=>{
  const placements=singlePlacementCandidates(family).filter(p=>p.purpose===base.purpose&&p.layout===base.pattern&&(!p.domainContext||p.domainContext===base.domainContext)&&(!p.shell||p.shell===base.shell));
  return placements.map(p=>({id:family.id,label:family.label,slot:p.slot,example:structuredClone(family.example)}));
 });
}
/** Validate draft transport and keep selected page purpose/pattern; Core validates the actual content and composition. */
export function pageCompositionDraft(raw,base){
 try{
  if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_PAGE_COMPOSITION_BYTES)return null;
  const v=JSON.parse(raw);
  if(!v||typeof v!=='object'||Array.isArray(v)||v.purpose!==base.purpose||v.pattern!==base.pattern||v.domainContext!==base.domainContext||v.candidates!==1||Object.hasOwn(v,'include'))return null;
  if(v.components!==undefined&&(!Array.isArray(v.components)||v.components.length>MAX_PAGE_COMPOSITION_ITEMS||v.components.some(c=>!c||typeof c!=='object'||Array.isArray(c))))return null;
  return v;
 }catch{return null;}
}
/** Select a new stable explicit id without overwriting any current caller-supplied id. */
export function appendPageComponent(request,choice){
 const components=request.components??[];
 if(components.length>=MAX_PAGE_COMPOSITION_ITEMS)return null;
 let n=1;while(components.some(c=>c.id==='custom-'+n))n++;
 return {...request,components:[...components,{id:'custom-'+n,purpose:choice.id,slot:choice.slot,...structuredClone(choice.example)}]};
}

/** Ignore JSON formatting only; preserve array and property order for exact replay. */
export function pageCompositionDirty(raw,base,applied){
 const draft=pageCompositionDraft(raw,base);
 return !draft||JSON.stringify(draft)!==JSON.stringify(applied);
}
/** Search metadata without compiling or mounting additional previews. */
export function filterPageCompositionChoices(choices,query){
 const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return choices.map((choice,index)=>({choice,index})).filter(({choice})=>{
  const haystack=[choice.label,choice.id,choice.slot].join(' ').toLowerCase();
  return words.every(word=>haystack.includes(word));
 });
}
