import test from 'node:test';
import assert from 'node:assert/strict';
import {createComponentVerdictCache} from './component-verdict-cache.mjs';

test('component verdicts reuse both exact accepted and rejected results independently of full output', () => {
  const cache = createComponentVerdictCache();
  let calls = 0;
  const load = () => { calls++; return {ok:false, errors:[{code:'P_CHECK',message:'forbidden'}]}; };
  assert.deepEqual(cache.probe('request-a', () => undefined, load), {ok:false, reason:'forbidden'});
  assert.deepEqual(cache.probe('request-a', () => undefined, load), {ok:false, reason:'forbidden'});
  assert.equal(calls, 1);
  assert.deepEqual(cache.probe('request-b', () => ({ok:true,value:{html:'large'}}), load), {ok:true});
  assert.equal(calls, 1);
  assert.deepEqual(cache.probe('request-b', () => undefined, load), {ok:true});
  assert.equal(calls, 1);
});

test('component verdict cache evicts and retries missing services', () => {
  const cache = createComponentVerdictCache({maxEntries:1});
  let calls = 0;
  const load = () => { calls++; return {ok:true}; };
  cache.probe('a', () => undefined, load);
  cache.probe('b', () => undefined, load);
  cache.probe('a', () => undefined, load);
  assert.equal(calls, 3);
  cache.record('missing', {ok:false, errors:[{code:'SERVICE_MISSING',message:'missing'}]});
  assert.deepEqual(cache.probe('missing', () => undefined, load), {ok:true});
  assert.equal(calls, 4);
});
