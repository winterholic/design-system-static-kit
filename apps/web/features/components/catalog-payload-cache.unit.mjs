import test from 'node:test';
import assert from 'node:assert/strict';
import {createCatalogPayloadCache} from './catalog-payload-cache.mjs';

test('successful parsed payloads are reused by URL; expiration and LRU bound retained data',async()=>{
  let time=0,calls=0;
  const cache=createCatalogPayloadCache({maxEntries:2,ttlMs:10,now:()=>time});
  const load=async()=>({value:++calls});
  const first=await cache.read('/search-index.json',load);
  assert.strictEqual(await cache.read('/search-index.json',load),first);
  await cache.read('/a',load);await cache.read('/b',load);
  assert.notStrictEqual(await cache.read('/search-index.json',load),first);
  time=20;
  assert.equal((await cache.read('/search-index.json',load)).value,5);
});
test('failed and aborted loads never populate cache',async()=>{
  const cache=createCatalogPayloadCache();
  await assert.rejects(cache.read('/a',async()=>{throw Error('failed');}));
  const controller=new AbortController();
  await assert.rejects(cache.read('/a',async()=>{controller.abort();return 'stale';},controller.signal),{name:'AbortError'});
  assert.equal(await cache.read('/a',async()=> 'fresh'),'fresh');
});


test('byte limit evicts oldest entries and does not retain oversized payloads',async()=>{
  const cache=createCatalogPayloadCache({maxEntries:12,maxBytes:40});
  let calls=0;
  const load=async()=>{calls++;return '1234567890';};
  await cache.read('/a',load);
  await cache.read('/b',load);
  await cache.read('/a',load);
  assert.equal(calls,3);
  const big=async()=>{calls++;return 'x'.repeat(100);};
  await cache.read('/big',big);
  await cache.read('/big',big);
  assert.equal(calls,5);
  await cache.read('/a',load);
  assert.equal(calls,5,'oversized response must not evict the useful entry');
});
test('a read of a different URL prunes expired cached data',async()=>{
  let time=0,calls=0;
  const cache=createCatalogPayloadCache({ttlMs:10,now:()=>time});
  const load=async()=>({value:++calls});
  await cache.read('/a',load);
  time=11;
  await cache.read('/b',load);
  // Move the injected clock back to prove /a was removed, not just stale.
  time=0;
  assert.equal((await cache.read('/a',load)).value,3);
});
