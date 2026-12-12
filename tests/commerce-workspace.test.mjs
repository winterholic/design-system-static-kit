import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeCommerce,commerceTotals,editCommerceCart} from '../src/platform/families/commerce-model.mjs';
import {assembleCommerce,replayCommerce} from '../src/platform/families/commerce-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {commerceFixture as f,emptyCommerce} from './fixtures/commerce-fixtures.mjs';
test('exact integer totals, discount not subtracted twice, free shipping threshold and empty cart',()=>{
 const original=JSON.stringify(f),t=commerceTotals(f);assert.deepEqual([t.subtotal,t.discount,t.shipping,t.total],[39000,10000,3000,42000]);
 const two=editCommerceCart(f,{variantId:'navy-s',quantity:2});assert.deepEqual([commerceTotals(two).subtotal,commerceTotals(two).shipping,commerceTotals(two).total],[78000,0,78000]);assert.equal(JSON.stringify(f),original);
 assert.equal(commerceTotals(emptyCommerce).total,0);
 assert.throws(()=>editCommerceCart(f,{variantId:'navy-m',quantity:1}),/재고/);
 assert.throws(()=>editCommerceCart(f,{variantId:'navy-s',quantity:5}),/재고/);
 assert.throws(()=>editCommerceCart(f,{variantId:'sand-l',quantity:1}),/재고/);
 assert.throws(()=>normalizeCommerce({...f,variants:[...f.variants,{...f.variants[0],id:'duplicate'}]}),/variant/);
});
test('actual Core assembly, canonical runtime and replay',()=>{
 for(const x of [f,emptyCommerce])for(const mode of ['light','dark']){
  const r=assembleCommerce(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayCommerce(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
 }
 const check=spawnSync(process.execPath,['scripts/generate-commerce-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(check.status,0,check.stderr);
});
