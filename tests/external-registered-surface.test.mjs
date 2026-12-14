import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleExternalStudy,compileBlueprint} from '../src/service/index.mjs';
import {REGISTERED_SURFACE_EXTENSIONS} from '../src/service/external-registered-surface.mjs';
import {readFileSync} from 'node:fs';
const routing=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url)));
for(const preset of REGISTERED_SURFACE_EXTENSIONS)for(const mode of ['light','dark'])test('registered surface '+preset+' '+mode,()=>{
 const q={version:1,preset,mode,content:{basis:'registered'}},r=assembleExternalStudy(q);assert.equal(r.ok,true,JSON.stringify(r.errors));const v=r.value;assert.deepEqual(assembleExternalStudy(v.envelope),r);
 const spec=v.externalStudy.registeredBasis;assert.deepEqual(Object.values(spec.plannedMaterials).sort(),routing.rows.find(x=>x.key==='external:'+preset).existingIds.slice().sort());assert.equal(v.externalStudy.productionPromotion,false);if(mode==='light'&&spec.plannedMaterials.surface){assert.deepEqual(spec.fallback,{from:'surface:glow-glass',to:'surface:soft-layered',reason:'X05: glow requires dark or auto'});assert.equal(spec.materials.surface,'surface:soft-layered');assert.ok(v.html.includes('Light mode: soft-layered surface'));}else{assert.equal(spec.fallback,null);assert.deepEqual(spec.materials,spec.plannedMaterials);}assert.equal(compileBlueprint(spec.blueprint).ok,true);assert.ok(v.standalone.includes('data-ext-registered="'+preset+'"'));assert.ok(v.standalone.includes('Third-party source and licenses'));assert.ok(v.externalStudy.noticeText.includes('magic-ui-'+preset));
 const original=assembleExternalStudy({version:1,preset,mode});assert.equal(original.ok,true);assert.ok(!original.value.standalone.includes('data-ext-registered='));
 assert.equal(assembleExternalStudy({...q,content:{basis:'registered',css:'body{}'}}).ok,false);assert.equal(assembleExternalStudy({...q,visual:'family:quiet'}).ok,false);
});
