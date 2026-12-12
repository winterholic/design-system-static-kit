import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleVisualStudy,VISUAL_STUDY_PRESETS} from '../src/service/index.mjs';
import {createVisualStudyEnvironment,STUDY_FAMILIES,STUDY_VISUALS} from '../src/platform/families/visual-study.mjs';
import {createPlatform} from '../src/platform/examples/minimal.mjs';
import {memberErrors} from '../src/platform/family.mjs';
test('five isolated candidates, 10 actual base contracts each, released registry unchanged',()=>{
 const released=createPlatform(),env=createVisualStudyEnvironment();
 assert.equal(released.registry.list('family').length,12);assert.equal(env.registry.list('family').length,17);assert.equal(STUDY_FAMILIES.length,5);
 for(const p of STUDY_FAMILIES){assert.equal(released.registry.get(p.id),null);const f=env.registry.get(p.id);assert.equal(Object.keys(f.members).length,10);
  for(const [id,m] of Object.entries(f.members))assert.deepEqual(memberErrors(env.registry.kind('base-component').implementation(id).contract,m),[],p.id+' '+id);
  assert.equal(STUDY_VISUALS[p.id].key,p.id.slice(7));
 }
});
test('same six purposes and fixed token selection, both modes, exact replay and truthful distinctness',()=>{
 for(const mode of ['light','dark']){
  const baseline=assembleVisualStudy({version:1,visual:'family:quiet',mode});assert.equal(baseline.ok,true,JSON.stringify(baseline.errors));
  for(const p of STUDY_FAMILIES){const r=assembleVisualStudy({version:1,visual:p.id,mode});assert.equal(r.ok,true,p.id+JSON.stringify(r.errors));
   assert.equal(r.value.status,'candidate');assert.deepEqual(r.value.manifest.selection,baseline.value.manifest.selection);
   assert.deepEqual(r.value.manifest.families.purposes,baseline.value.manifest.families.purposes);
   assert.equal(r.value.comparison.length,VISUAL_STUDY_PRESETS.length-1);
   for(const row of r.value.comparison)assert.equal(row.meetsFloor,row.values>=12&&row.categories.length>=6);
   assert.ok(r.value.standalone.includes('data-study-layout="'+p.layout+'"'));assert.ok(r.value.standalone.includes('data-family="'+p.id.slice(7)+'"'));
   assert.deepEqual(assembleVisualStudy(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
  }
 }
});
test('no arbitrary visual/css, mode or environment selection',()=>{
 for(const q of [null,{version:1,visual:'__proto__',mode:'light'},{version:1,visual:'family:study-swiss',mode:'auto'},{version:1,visual:'family:quiet',mode:'light',css:'body{}'}])assert.equal(assembleVisualStudy(q).errors[0].code,'BAD_REQUEST');
});
