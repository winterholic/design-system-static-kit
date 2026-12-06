import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluatePurposeTypeChoices} from './purpose-type-availability.mjs';
import {readCQ, requestFor} from './purpose-handoff.mjs';
import * as service from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';

test('deferred purpose type choices preserve the exact original Core requests and decisions', () => {
  const family = service.getPlatformMaterial({id:'purpose:card.pricing'}).value;
  const ids = kind => listAllMaterials(service.listPlatformMaterials, kind).map(row => row.id);
  const registry = {visuals:ids('family'), palettes:ids('palette'), sets:ids('subtoken-set'), types:ids('type-system')};
  const values = registry.types.slice(0,2).map(id => id.slice('type-system:'.length));
  const query = 'visual=bold&mode=dark&device=390&c_plan=Custom';
  const cq = readCQ(Object.fromEntries(new URLSearchParams(query)), family, registry);
  const requests = [];
  const verdict = request => {
    const result = service.assembleComponents(request);
    return result.ok ? {ok:true} : {ok:false,reason:result.errors.map(e => e.message).join(' ')};
  };
  const results = evaluatePurposeTypeChoices({family,registry,query,values,probe:request => { requests.push(request); return verdict(request); }});
  assert.deepEqual(requests, values.map(type => requestFor(family,{...cq,type})));
  assert.deepEqual(results, requests.map((request,i) => ({value:values[i],...verdict(request)})));
  for (const invalid of [[], ['unknown'], [values[0],values[0]], Array(13).fill(values[0])]) {
    assert.equal(evaluatePurposeTypeChoices({family,registry,query,values:invalid,probe:() => assert.fail('invalid batch must not reach Core')}),null);
  }
});
