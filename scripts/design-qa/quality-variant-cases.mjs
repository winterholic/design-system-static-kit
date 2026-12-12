// The quality study must survive user-selectable themes and authored layout alternatives.
// Select actual valid Blueprint inputs deterministically, and keep every refused attempt.
import {createBlueprint,templateList,themes,layoutOptionsOf} from '../../src/catalog/index.mjs';
import {compileBlueprint} from '../../src/service/index.mjs';
export const VARIANT_WIDTHS=Object.freeze([1440,1024,390]);
export function variantCases({catalog=templateList,themeMap=themes,slotsFor=layoutOptionsOf,make=createBlueprint,compile=b=>compileBlueprint(b,{include:[]})}={}){
 const ts=[...catalog].sort((a,b)=>a.id.localeCompare(b.id,'en'));
 const ids=Object.keys(themeMap).sort();
 const result=[],attempts=[],uncovered=[];
 const options=t=>slotsFor(t.id).flatMap(s=>s.options.filter(o=>o.recommended).map(o=>({[s.id]:o.id})));
 function tryCase(lane,t,themeId,layout,index){
  const theme=themeMap[themeId],variant=theme.variants?.[index%(theme.variants.length||1)]?.id;
  const palette=theme.palettes?.[(index+1)%(theme.palettes.length||1)];
  const requested={template:t.id,theme:themeId,variant:variant??null,palette:palette??null,layout};
  let b,r;
  try{b=make(t.id,themeId,palette,{themeVariant:variant,layout});r=compile(b);}
  catch(e){attempts.push({lane,requested,reason:String(e.message??e)});return false;}
  if(!r.ok){attempts.push({lane,requested,reason:r.errors?.map(x=>x.code+':'+x.path)??[]});return false;}
  // Refuse a no-op layout selection rather than calling it a changed layout.
  if(Object.keys(layout).length){
   const without=make(t.id,themeId,palette,{themeVariant:variant});
   if(JSON.stringify(b.tree)===JSON.stringify(without.tree)){attempts.push({lane,requested,reason:'layout did not change tree'});return false;}
  }
  result.push({id:'case-'+String(result.length+1).padStart(3,'0'),lane,templateId:t.id,pageType:t.pageType,requested,blueprint:b});
  return true;
 }
 for(const [i,t] of ts.entries()){
  const order=[...ids.slice(i%ids.length),...ids.slice(0,i%ids.length)].filter(id=>id!==t.theme);
  let selected=false;
  for(const id of order){if(tryCase('alternate-theme',t,id,{},i)){selected=true;break;}}
  if(!selected)uncovered.push({lane:'alternate-theme',template:t.id});
  const ls=options(t);if(!ls.length)continue;
  selected=false;
  for(const [j,l] of ls.entries()){if(tryCase('changed-layout',t,t.theme,l,i+j)){selected=true;break;}}
  if(!selected)uncovered.push({lane:'changed-layout',template:t.id});
 }
 // Do not assume the per-template rotation reached every authored theme.
 for(const [i,id] of ids.entries()){
  if(result.some(x=>x.requested.theme===id))continue;
  const order=[...ts.slice(i%ts.length),...ts.slice(0,i%ts.length)];
  let selected=false;for(const t of order){if(tryCase('theme-gap',t,id,{},i)){selected=true;break;}}
  if(!selected)uncovered.push({lane:'theme-gap',theme:id});
 }
 const coverage={templates:ts.length,themes:ids.length,layoutEligible:ts.filter(t=>options(t).length).length,alternateTemplates:new Set(result.filter(x=>x.lane==='alternate-theme').map(x=>x.templateId)).size,changedLayouts:new Set(result.filter(x=>x.lane==='changed-layout').map(x=>x.templateId)).size,actualThemes:new Set(result.map(x=>x.requested.theme)).size};
 return {version:1,cases:result,coverage,attempts,uncovered};
}
