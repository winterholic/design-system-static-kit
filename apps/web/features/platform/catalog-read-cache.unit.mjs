import test from 'node:test';
import assert from 'node:assert/strict';
import {createCatalogReadCache} from './catalog-read-cache.mjs';

test('identical registered catalog reads reuse the exact successful Core result', () => {
  const cache = createCatalogReadCache();
  let calls = 0;
  const load = () => ({ok: true, value: {n: ++calls}});
  const first = cache.read('recommend', {mode:'light', selected:['a']}, load);
  assert.strictEqual(cache.read('recommend', {mode:'light', selected:['a']}, load), first);
  assert.notStrictEqual(cache.read('recommend', {mode:'dark', selected:['a']}, load), first);
  assert.notStrictEqual(cache.read('other', {mode:'light', selected:['a']}, load), first);
  assert.equal(calls, 3);
});

test('failed reads are retried, and eviction is bounded', () => {
  const cache = createCatalogReadCache({maxEntries: 1});
  let calls = 0;
  const load = () => ({ok: ++calls > 1, value: calls});
  assert.equal(cache.read('palette', {id:'a'}, load).ok, false);
  assert.equal(cache.read('palette', {id:'a'}, load).ok, true);
  assert.equal(cache.read('palette', {id:'a'}, load).value, 2);
  cache.read('palette', {id:'b'}, load);
  assert.equal(cache.read('palette', {id:'a'}, load).value, 4);
});

test('oversized successful results are not retained', () => {
  const cache = createCatalogReadCache({maxBytes: 32});
  let calls = 0;
  const load = () => ({ok:true, value:'x'.repeat(100), calls:++calls});
  cache.read('palette', {id:'a'}, load);
  cache.read('palette', {id:'a'}, load);
  assert.equal(calls, 2);
});
