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
