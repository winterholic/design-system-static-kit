import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getMaterial,LAYOUT_COMPONENTS} from '../src/service/index.mjs';
import {PURPOSE_STUDIO_RECIPES} from '../apps/web/features/platform/purpose-studio-recipes.mjs';
import {HANDOFF_BASELINE} from '../apps/web/features/platform/purpose-handoff-data.mjs';
const manifest=JSON.parse(readFileSync(new URL('../docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json',import.meta.url),'utf8'));
const materials=new Map(manifest.materials.map(m=>[m.id,m]));
test('explicit purpose recipe evidence is live and never promotes the default handoff',()=>{
 for(const recipe of PURPOSE_STUDIO_RECIPES){
  const row=materials.get(recipe.id),proof=row?.evidence?.purposeRecipe;
  assert.equal(HANDOFF_BASELINE[recipe.id]?.allowed,false,recipe.id+' default remains refused');
  assert.equal(row?.status,'verified',recipe.id);
  assert.ok(row.studioSurfaces.includes('web:/studio/purpose-recipes'),recipe.id);
  assert.equal(proof?.scope,'selected-purpose-page-recipe',recipe.id);
  assert.equal(proof.placement,recipe.placement,recipe.id);
  assert.equal(proof.visual,recipe.visual,recipe.id);
  for(const key of ['ok','singleSlot','rendered','replayed','blueprintReplay','inputChanged','invalidRejected','widthRoundtrip','invalidSelection'])assert.equal(proof[key],true,recipe.id+': '+key);
 }
});
test('direct layout parts and Cluster retain their distinct selected specimen contracts',()=>{
 for(const part of LAYOUT_COMPONENTS.filter(p=>p.blueprint.field==='layouts')){
  const row=materials.get(part.id),proof=row?.evidence?.layoutPartSpecimen;
  assert.equal(row?.status,'verified',part.id);
  assert.ok(row.studioSurfaces.includes('web:/studio/layout-parts'));
  assert.equal(row.blueprintExpressible,true,part.id+' existing layouts field');
  assert.equal(proof?.scope,'standalone-layout-part-specimen');
  assert.equal(proof.pageBlueprint,false);
  assert.equal(proof.ok,true);
  assert.deepEqual(proof.modes.map(m=>m.mode).sort(),['dark','light']);
  for(const mode of proof.modes){assert.equal(mode.ok,true);assert.equal(mode.distinctOptions,true);assert.ok(mode.outputs.every(o=>o.ok&&o.replayed&&o.runtime&&o.invalidRejected&&o.widthRoundtrip));}
 }
 const cluster=materials.get('layout-primitive:cluster'),proof=cluster?.evidence?.clusterPrimitive;
 assert.equal(cluster?.status,'verified');
 assert.ok(cluster.studioSurfaces.includes('web:/studio/layout-primitives'));
 assert.equal(getMaterial({id:cluster.id}).value.blueprint,null,'legacy primitive is not a direct component');
 assert.equal(proof?.scope,'selected-legacy-pattern-cluster');
 assert.equal(proof.ok,true);
 assert.equal(proof.records.length,4);
 assert.ok(proof.records.every(row=>row.ok&&row.wrapCss&&row.contentChanged&&row.invalidRejected));
 const plan=materials.get('component:plan');
 assert.equal(plan.status,'verified');
 assert.equal(getMaterial({id:plan.id}).value.examples.length,0,'nested plan has no fabricated standalone example');
 assert.ok(plan.qualityVerdict.evidenceRefs.some(ref=>ref.startsWith('tests/plan-card-quality.test.mjs:')));
});
