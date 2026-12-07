import test from 'node:test';
import assert from 'node:assert/strict';
import {EXPLORE_PALETTE_SCHEMA,compactCompareVerdict,verifiedCompareVerdicts} from '../explore/compare-palette-verdicts.mjs';
const version={engineVersion:'test/1',catalogVersion:'1'};
const key='a'.repeat(32);
const index={schemaVersion:EXPLORE_PALETTE_SCHEMA,...version,verdicts:{[key]:{ok:false,reason:'blocked'}}};
test('compact comparison evidence preserves actual Core success and rejection',()=>{
  assert.deepEqual(compactCompareVerdict({ok:true,value:{candidates:[{}]}}),{ok:true});
  assert.deepEqual(compactCompareVerdict({ok:false,errors:[{code:'P_TEST',message:'blocked'}]}),{ok:false,reason:'blocked'});
  for(const result of [{ok:true,value:{candidates:[]}},{ok:false,errors:[]},{ok:false,errors:[{code:'INTERNAL',message:'oops'}]},{ok:false,errors:[{code:'SERVICE_MISSING',message:'oops'}]}])assert.equal(compactCompareVerdict(result),null);
});
test('comparison index fails closed for stale, malformed or missing evidence',()=>{
  const verified=verifiedCompareVerdicts(index,version);
  assert.deepEqual(verified.get(key),{ok:false,reason:'blocked'});
  assert.equal(verified.get('b'.repeat(32)),undefined);
  for(const invalid of [{...index,engineVersion:'old'},{...index,catalogVersion:'old'},{...index,verdicts:{[key]:{ok:false}}},{...index,verdicts:{bad:{ok:true}}},{...index,verdicts:{}}])assert.equal(verifiedCompareVerdicts(invalid,version),null);
});
