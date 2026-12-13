// Closed one-document composition of distinct, bounded native candidates.
import {assembleComponents} from './platform-components.mjs';
import {getPurposeFamily} from '../platform/families/index.mjs';
import {attachNativeStudy} from './native-study-assembly.mjs';
import {controlStudyFragment,NATIVE_CONTROL_STUDIES} from './native-control-study.mjs';
import {motionStudyFragment,NATIVE_MOTION_STUDIES} from './native-motion-study.mjs';
import {creativeStudyFragment,NATIVE_CREATIVE_STUDIES} from './native-creative-study.mjs';
import {guard,fail,isPlain,badRequest,checkKeys} from './envelope.mjs';
export const NATIVE_BOARD_PRESET='native-board';
const registry=new Map([...NATIVE_CONTROL_STUDIES.map(id=>[id,controlStudyFragment]),...NATIVE_MOTION_STUDIES.map(id=>[id,motionStudyFragment]),...NATIVE_CREATIVE_STUDIES.filter(id=>id!=='creative-review').map(id=>[id,creativeStudyFragment])]);
export const NATIVE_BOARD_MATERIALS=Object.freeze([...registry.keys()]);
// Fixed existing purpose examples only; Core remains the sole authority for compatibility and contrast.
export const NATIVE_BOARD_REGISTERED=Object.freeze(['purpose:card.kpi','purpose:form.grouped-select','purpose:media.image-comparison']);
const registeredVisuals=Object.freeze(['family:quiet','family:soft']);
const defaults={layout:'grid',items:[{preset:'cascade-select'},{preset:'transition-panel'},{preset:'image-crop'}]};
const css='.native-study-board{display:grid;gap:16px;min-width:0;align-items:start}.native-study-board[data-layout=grid]{grid-template-columns:repeat(2,minmax(0,1fr))}.native-study-board>*{min-width:0;margin:0;max-width:none;box-sizing:border-box;border:1px solid var(--kit-border,currentColor);border-radius:12px}@media(max-width:700px){.native-study-board[data-layout=grid]{grid-template-columns:minmax(0,1fr)}}';
function plan(input){
 const c=input===undefined?defaults:input;
 if(!isPlain(c)||Object.keys(c).some(k=>!['layout','items','registered'].includes(k))||!['grid','stack'].includes(c.layout)||!Array.isArray(c.items)||c.items.length<2||c.items.length>3)return fail([badRequest('$args.content','Expected grid/stack and 2–3 distinct materials')]);
 const seen=new Set(),parts=[];
 for(const [i,item] of c.items.entries()){
  const path='$args.content.items.'+i;
  if(!isPlain(item)||Object.keys(item).some(k=>!['preset','content'].includes(k))||!registry.has(item.preset))return fail([badRequest(path,'Expected a known single material; nested compositions are forbidden')]);
  if(seen.has(item.preset))return fail([badRequest(path+'.preset','Duplicate material')]);seen.add(item.preset);
  const part=registry.get(item.preset)(item.preset,item.content);if(!part)return fail([badRequest(path+'.content','Invalid bounded material content')]);
  parts.push({...part,preset:item.preset});
 }
 const registered=[];
 if(Object.hasOwn(c,'registered')){
  if(!Array.isArray(c.registered)||c.registered.length>2)return fail([badRequest('$args.content.registered','Expected zero to two registered purpose examples')]);
  const used=new Set();
  for(const [i,item] of c.registered.entries()){
   const path='$args.content.registered.'+i;
   if(!isPlain(item)||Object.keys(item).some(k=>!['purpose','visual'].includes(k))||!NATIVE_BOARD_REGISTERED.includes(item.purpose)||!registeredVisuals.includes(item.visual))return fail([badRequest(path,'Expected an allowed registered purpose and visual; arbitrary content is forbidden')]);
   if(used.has(item.purpose))return fail([badRequest(path+'.purpose','Duplicate registered purpose')]);used.add(item.purpose);
   registered.push({purpose:item.purpose,visual:item.visual});
  }
 }
 return {ok:true,layout:c.layout,parts,registered,explicitRegistered:Object.hasOwn(c,'registered')};
}
export function assembleNativeStudyBoard(request){
 return guard(()=>{
  if(!isPlain(request))return fail([badRequest('$args','Expected native board request')]);
  const bad=checkKeys(request,['version','preset','mode','content'],'$args');if(bad)return fail([bad]);
  if(request.version!==1||request.preset!==NATIVE_BOARD_PRESET||!['light','dark'].includes(request.mode))return fail([badRequest('$args','Expected native board version 1 and light/dark mode')]);
  const p=plan(request.content);if(!p.ok)return p;
  const unique=[...new Map(p.parts.map(x=>[x.group,x])).values()];
  const content={layout:p.layout,items:p.parts.map(({preset,content})=>({preset,content})),...(p.explicitRegistered?{registered:p.registered}:{})};
  // Preserve the previous default envelope and output when registered examples are omitted.
  const items=p.registered.length?p.registered.map((x,i)=>({...getPurposeFamily(x.purpose).example,...x,id:'native-board-registered-'+i})):[{purpose:'purpose:card.kpi',visual:'family:quiet',id:'native-board-card',content:{label:'Review progress',value:'82%',caption:'Completed checks'}}];
  const base=assembleComponents({context:'dashboard',mode:request.mode,density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp',items});
  const fragment='<div class="native-study-board" data-layout="'+p.layout+'">'+p.parts.map(x=>x.fragment).join('')+'</div>';
  return attachNativeStudy(base,{fragment,css:css+unique.map(x=>x.css).join(''),script:unique.map(x=>x.script).join(''),request,content,metadata:{nativeBoard:{boundary:'one-document-independent-state',runtimeGroups:unique.map(x=>x.group),items:content.items.map(x=>x.preset),...(p.explicitRegistered?{registered:p.registered}:{}),availableRegistered:NATIVE_BOARD_REGISTERED,availableMaterials:NATIVE_BOARD_MATERIALS,registeredVisuals,productionPromotion:false}}});
 });
}
