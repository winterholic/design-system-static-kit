import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecentAssemblyCache} from './recent-assembly-cache.mjs';

test('recent candidate cache promotes only the identical successful envelope, once', () => {
  const cache = createRecentAssemblyCache();
  const result = {ok:true, value:{candidates:[{value:{html:'<main>same</main>', standalone:'<html>same</html>', css:'x', blueprint:{}}}]}};
  cache.record('exact-request', result);
  cache.record('rejected', {ok:false,errors:[{message:'no'}]});
  assert.equal(cache.get('rejected'), undefined);
  assert.equal(cache.take('other-request'), undefined);
  assert.strictEqual(cache.get('exact-request'), result);
  assert.strictEqual(cache.take('exact-request'), result);
  assert.equal(cache.take('exact-request'), undefined);
});

test('recent candidate storage evicts by count and bytes without affecting active previews', () => {
  const cache = createRecentAssemblyCache({maxEntries:1,maxBytes:256});
  cache.record('first',{ok:true,value:'a'});
  cache.record('second',{ok:true,value:'b'});
  assert.equal(cache.get('first'),undefined);
  cache.record('oversize',{ok:true,value:'x'.repeat(500)});
  assert.equal(cache.get('oversize'),undefined);
  assert.equal(cache.take('second').value,'b');
});
