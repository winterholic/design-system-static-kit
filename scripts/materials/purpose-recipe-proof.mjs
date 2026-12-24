/** Explicit recipe-route evidence. Default automatic handoff verdicts remain untouched. */
import {createHash} from 'node:crypto';
import * as service from '../../src/service/index.mjs';
import {listAllMaterials,purposePlacementOf} from '../../apps/web/features/platform/material-library.mjs';
import {evaluatePurposeStudioHandoff} from '../../apps/web/features/platform/purpose-handoff.mjs';
import {PURPOSE_STUDIO_RECIPES,purposeRecipeSelection,purposeRecipeInput,purposeRecipeHref} from '../../apps/web/features/platform/purpose-studio-recipes.mjs';
const hash = value => createHash('sha256').update(value).digest('hex').slice(0,16);
const recipes=new Map(PURPOSE_STUDIO_RECIPES.map(r=>[r.id,r]));
const list=kind=>listAllMaterials(service.listPlatformMaterials,kind);
let registry;
/** Same current Core registry shape used by the selected recipe route. */
function recipeRegistry(){
 return registry??={families:list('purpose-family').map(row=>service.getPlatformMaterial({id:row.id}).value),visuals:list('family').map(row=>row.id),palettes:list('palette').map(row=>row.id),sets:list('subtoken-set').map(row=>row.id),types:list('type-system').map(row=>row.id)};
}
const scope='selected-purpose-page-recipe';
const fail=reason=>({scope,ok:false,reason});
export function selectedPurposeRecipeProbe(id){
 const recipe=recipes.get(id);
 if(!recipe)return null;
 const registry=recipeRegistry(),family=registry.families.find(f=>f?.id===id);
 if(!family)return fail('registered purpose family missing');
 const selection=purposeRecipeSelection(new URLSearchParams({family:id,mode:'light',device:'390'}));
 const input=selection&&purposeRecipeInput(family,selection,registry);
 if(!input)return fail('registered recipe selection did not resolve');
 const evaluated=evaluatePurposeStudioHandoff({family,cq:input.cq,service,registry});
 if(!evaluated.allowed||!evaluated.handoff)return fail(evaluated.handoffReason??'current Core refused selected recipe');
 const h=evaluated.handoff,request=h.request,component=request.components?.[0],value=h.result.value.candidates[0].value;
 const placement=purposePlacementOf(recipe.placement),marker='data-purpose="'+id.slice('purpose:'.length)+'"';
 const singleSlot=Boolean(placement&&request.components.length===1&&component.purpose===id&&component.slot===placement.slot&&component.family==='family:'+recipe.visual&&h.normalized.device===390);
 const rendered=value.html.includes(marker);
 const rerun=service.assembleDesign(request),replayed=rerun.ok&&rerun.value.candidates[0].value.html===value.html&&rerun.value.candidates[0].value.css===value.css;
 // compileBlueprint returns standalone HTML, whereas assembleDesign returns a fragment. Check exact contained fragment and exact CSS, not byte equality of different envelopes.
 const compiled=service.compileBlueprint(value.blueprint,{include:['html','css']});
 const blueprintReplay=compiled.ok&&compiled.value.html.includes(value.html)&&compiled.value.css===value.css;
 const changed=structuredClone(request),content=changed.components[0].content,editKey=typeof content.title==='string'?'title':typeof content.label==='string'?'label':null;
 if(editKey)content[editKey]+=' · Coverage';
 const edited=editKey?service.assembleDesign(changed):null;
 const inputChanged=Boolean(edited?.ok&&edited.value.candidates[0].value.html.includes('Coverage')&&edited.value.candidates[0].value.html!==value.html);
 const invalid=service.assembleDesign({...request,components:[{...component,slot:'non-existent-coverage-slot'}]});
 const invalidRejected=!invalid.ok;
 const widthRoundtrip=[390,1280].every(device=>{
  const next=purposeRecipeSelection(new URL(purposeRecipeHref({...selection,device}),'https://local.invalid').searchParams);
  return next?.recipe.id===id&&next.mode==='light'&&next.device===device;
 });
 const invalidSelection=purposeRecipeSelection(new URLSearchParams({family:id,device:'999'}))===null;
 const ok=Boolean(singleSlot&&rendered&&replayed&&blueprintReplay&&inputChanged&&invalidRejected&&widthRoundtrip&&invalidSelection);
 return {scope,ok,mode:'light',device:390,placement:recipe.placement,visual:recipe.visual,configuration:recipe.configuration,singleSlot,rendered,replayed,blueprintReplay,inputChanged,editKey,invalidRejected,widthRoundtrip,invalidSelection,outputHash:hash(value.html+value.css)};
}
/** This audit does not write the generated material ledger. */
export function auditSelectedPurposeRecipes(){
 const records=PURPOSE_STUDIO_RECIPES.map(recipe=>({id:recipe.id,...selectedPurposeRecipeProbe(recipe.id)}));
 return {scope:'selected-purpose-recipe-audit-only',ok:records.every(record=>record.ok),records};
}
