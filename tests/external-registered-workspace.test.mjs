import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleExternalStudy} from '../src/service/index.mjs';
import {REGISTERED_WORKSPACE_EXTENSIONS} from '../src/service/external-registered-workspace.mjs';
import {readFileSync} from 'node:fs';
const routing=JSON.parse(readFileSync(new URL('../docs/dev/external-materials/candidate-routing.json',import.meta.url)));
for(const preset of REGISTERED_WORKSPACE_EXTENSIONS)for(const mode of ['light','dark'])test('registered workspace '+preset+' '+mode,()=>{
 const q={version:1,preset,mode,content:{basis:'registered'}},r=assembleExternalStudy(q);assert.equal(r.ok,true,JSON.stringify(r.errors));const v=r.value;assert.deepEqual(assembleExternalStudy(v.envelope),r);assert.deepEqual(v.externalStudy.registeredBasis.materials,routing.rows.find(x=>x.key==='external:'+preset).existingIds);assert.equal(v.externalStudy.productionPromotion,false);assert.ok(v.standalone.includes('data-ext-registered-workspace="'+preset+'"'));for(const id of v.externalStudy.registeredBasis.materials)assert.ok(v.html.includes('data-purpose="'+id.slice(8)+'"'));assert.ok(v.standalone.includes('Third-party source and licenses'));
 assert.equal(assembleExternalStudy({...q,content:{basis:'registered',css:'body{}'}}).ok,false);assert.equal(assembleExternalStudy({...q,palette:'palette:static-kit'}).ok,false);
 const original=assembleExternalStudy({version:1,preset,mode});assert.equal(original.ok,true);assert.ok(!original.value.standalone.includes('data-ext-registered-workspace='));assert.equal(original.value.externalStudy.registeredBasis,undefined);if(original.value.envelope.content)assert.deepEqual(assembleExternalStudy(original.value.envelope),original);
});
