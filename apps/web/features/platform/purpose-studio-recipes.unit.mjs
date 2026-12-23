import test from 'node:test';
import assert from 'node:assert/strict';
import * as service from '@winterholic/design-system-static-kit/service';
import {listAllMaterials,purposePlacementOf} from './material-library.mjs';
import {evaluatePurposeStudioHandoff} from './purpose-handoff.mjs';
import {PURPOSE_STUDIO_RECIPES,purposeRecipeSelection,purposeRecipeInput,purposeRecipeHref} from './purpose-studio-recipes.mjs';
import {HANDOFF_BASELINE} from './purpose-handoff-data.mjs';
const list=kind=>listAllMaterials(service.listPlatformMaterials,kind);
const registry={families:list('purpose-family').map(row=>service.getPlatformMaterial({id:row.id}).value),visuals:list('family').map(r=>r.id),palettes:list('palette').map(r=>r.id),sets:list('subtoken-set').map(r=>r.id),types:list('type-system').map(r=>r.id)};
test('explicit recipes cover exactly the current default-denied families',()=>{
 assert.equal(PURPOSE_STUDIO_RECIPES.length,23);
 assert.deepEqual(PURPOSE_STUDIO_RECIPES.map(r=>r.id).sort(),Object.values(HANDOFF_BASELINE).filter(r=>!r.allowed).map(r=>r.id).sort());
});
for(const recipe of PURPOSE_STUDIO_RECIPES)test(recipe.id+' real single-slot handoff and replay',()=>{
 const s=purposeRecipeSelection(new URLSearchParams({family:recipe.id,device:'390'}));
 const family=registry.families.find(f=>f.id===recipe.id);
 const input=purposeRecipeInput(family,s,registry);
 assert.ok(input);assert.ok(purposePlacementOf(recipe.placement));
 assert.deepEqual(purposeRecipeSelection(new URL(purposeRecipeHref(s),'https://local.test').searchParams),s);
 const evaluated=evaluatePurposeStudioHandoff({family,cq:input.cq,service,registry});
 assert.equal(evaluated.allowed,true,evaluated.handoffReason);
 const h=evaluated.handoff,component=h.request.components[0],v=h.result.value.candidates[0].value;
 assert.equal(h.request.components.length,1);
 assert.equal(component.purpose,recipe.id);
 assert.equal(component.slot,purposePlacementOf(recipe.placement).slot);
 assert.equal(component.family,'family:'+recipe.visual);
 assert.equal(h.normalized.device,390);
 assert.ok(v.html.includes('data-purpose="'+recipe.id.slice(8)+'"'));
 const replay=service.compileBlueprint(v.blueprint,{include:['html']});
 assert.equal(replay.ok,true);assert.ok(replay.value.html.includes('data-purpose="'+recipe.id.slice(8)+'"'));
});
test('invalid, duplicate and unknown query choices are refused',()=>{
 for(const q of ['family=unknown','mode=auto','device=999','mode=dark&mode=light','extra=1'])assert.equal(purposeRecipeSelection(new URLSearchParams(q)),null);
});
