import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign,compileBlueprint,getPlatformMaterial,listPlatformMaterials} from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';
import {DOMAIN_PAGE_SCENARIOS} from './domain-page-scenarios.mjs';
import {API_WORKSPACE_PRESETS} from './workspace-presets.mjs';
import {PAGE_COMPOSITION_PRESETS,PAGE_COMPOSITION_INCLUDE,pageCompositionSelection,pageCompositionRequest,pageCompositionChoices,pageCompositionDraft,appendPageComponent} from './page-composition.mjs';
test('all existing page baselines are valid full pages with exact Blueprint replay',()=>{
 assert.equal(PAGE_COMPOSITION_PRESETS.length,4+2*DOMAIN_PAGE_SCENARIOS.length);
 for(const p of PAGE_COMPOSITION_PRESETS){
  const request=pageCompositionRequest(p),r=assembleDesign(request,{include:PAGE_COMPOSITION_INCLUDE});
  assert.ok(r.ok,p.id+': '+JSON.stringify(r.errors));const c=r.value.candidates[0];assert.ok(c.quality.ok);assert.ok(c.value.blueprint);
  const replay=compileBlueprint(c.value.blueprint,{include:['html','css']});assert.ok(replay.ok,p.id);assert.equal(replay.value.html,c.value.standalone,p.id);
  assert.deepEqual(pageCompositionDraft(JSON.stringify(request),request),request);
 }
});
test('add a registered log viewer to pending API page without replacing existing content',()=>{
 const p=pageCompositionSelection(new URLSearchParams('preset=api-pending')),request=pageCompositionRequest(p);
 const family=getPlatformMaterial({id:'purpose:table.log-viewer'}).value;
 const choices=pageCompositionChoices(request,[family]);assert.ok(choices.some(c=>c.slot==='detail'));
 const original=API_WORKSPACE_PRESETS.success.components.find(c=>c.id==='api-events');
 const next=appendPageComponent(request,{id:original.purpose,slot:original.slot,example:{content:original.content}});
 assert.equal(next.components.length,3);assert.deepEqual(next.components.slice(0,2),request.components);assert.equal(next.components[2].id,'custom-1');
 const r=assembleDesign(next,{include:PAGE_COMPOSITION_INCLUDE});assert.ok(r.ok,JSON.stringify(r.errors));const v=r.value.candidates[0].value;
 assert.match(v.standalone,/data-purpose="table.log-viewer"/);assert.match(v.standalone,/요청 정보/);assert.match(v.standalone,/응답 정보/);
 const replay=compileBlueprint(v.blueprint,{include:['html']});assert.ok(replay.ok);assert.equal(replay.value.html,v.standalone);
 const bad={...next,components:next.components.map((c,i)=>i===2?{...c,slot:'unknown-slot'}:c)};assert.equal(assembleDesign(bad).ok,false);
});
test('invalid or unbounded draft cannot change the chosen page contract',()=>{
 const p=PAGE_COMPOSITION_PRESETS[0],base=pageCompositionRequest(p);
 for(const raw of ['[]','invalid',JSON.stringify({...base,candidates:2}),JSON.stringify({...base,pattern:'unknown'}),JSON.stringify({...base,include:['html']}),JSON.stringify({...base,components:Array(13).fill({})})])assert.equal(pageCompositionDraft(raw,base),null);
 assert.equal(pageCompositionSelection(new URLSearchParams('preset=unknown')),null);
 assert.equal(pageCompositionSelection(new URLSearchParams('preset=api-pending&preset=ide')),null);
 const families=listAllMaterials(listPlatformMaterials,'purpose-family');assert.ok(families.length>100);
});

test('edited full page title reaches the canonical output with explicit components',()=>{
 const base=pageCompositionRequest(PAGE_COMPOSITION_PRESETS[0]);
 const changed={...base,content:{...base.content,title:'복합 페이지 변경 검증'}};
 const result=assembleDesign(changed,{include:PAGE_COMPOSITION_INCLUDE});
 assert.ok(result.ok,JSON.stringify(result.errors));
 const output=result.value.candidates[0].value;
 assert.ok(output.standalone.includes(changed.content.title));
 assert.ok(output.standalone.includes('요청 정보'));
 assert.equal(compileBlueprint(output.blueprint,{include:['html']}).value.html,output.standalone);
});

test('formatting-only edits are clean but changed content and invalid input remain dirty',async()=>{
 const {pageCompositionDirty}=await import('./page-composition.mjs');
 const base=pageCompositionRequest(PAGE_COMPOSITION_PRESETS[0]);
 assert.equal(pageCompositionDirty(JSON.stringify(base),base,base),false);
 assert.equal(pageCompositionDirty(JSON.stringify({...base,content:{...base.content,title:'changed'}}),base,base),true);
 assert.equal(pageCompositionDirty('{',base,base),true);
});
test('material metadata filtering preserves original choice indices and matches all terms',async()=>{
 const {filterPageCompositionChoices}=await import('./page-composition.mjs');
 const choices=[{id:'purpose:table.log-viewer',label:'로그',slot:'detail'},{id:'purpose:table.grid',label:'표',slot:'main'}];
 assert.deepEqual(filterPageCompositionChoices(choices,'TABLE DETAIL'),[{choice:choices[0],index:0}]);
 assert.deepEqual(filterPageCompositionChoices(choices,'표'),[{choice:choices[1],index:1}]);
 assert.equal(filterPageCompositionChoices(choices,'missing').length,0);
 assert.equal(filterPageCompositionChoices(choices,' ').length,2);
});
