import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleExternalStudy} from '../src/service/index.mjs';
import {REGISTERED_STATE_EXTENSIONS} from '../src/service/external-registered-state.mjs';
import {readFileSync} from 'node:fs';
const routing=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url)));
for(const preset of REGISTERED_STATE_EXTENSIONS)for(const mode of ['light','dark'])test('registered state '+preset+' '+mode,()=>{
 const q={version:1,preset,mode,content:{basis:'registered'}},r=assembleExternalStudy(q);assert.equal(r.ok,true,JSON.stringify(r.errors));const v=r.value;assert.deepEqual(assembleExternalStudy(v.envelope),r);
 assert.deepEqual(Object.values(v.externalStudy.registeredBasis.materials),routing.rows.find(x=>x.key==='external:'+preset).existingIds);assert.equal(v.externalStudy.productionPromotion,false);assert.ok(v.standalone.includes('data-ext-state="'+preset+'"'));assert.ok(v.standalone.includes('Third-party source and licenses'));assert.equal(v.externalStudy.provenance[0].license,preset==='gesture'?'Apache-2.0':'MIT');
 assert.equal(assembleExternalStudy({...q,content:{basis:'registered',css:'body{}'}}).ok,false);assert.equal(assembleExternalStudy({...q,palette:'palette:static-kit'}).ok,false);
 const original=assembleExternalStudy({version:1,preset,mode});assert.equal(original.ok,true);assert.ok(!original.value.standalone.includes('data-ext-state='));
});
