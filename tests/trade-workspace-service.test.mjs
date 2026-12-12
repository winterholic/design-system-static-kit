import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleTradeWorkspace,TRADE_PRESETS,compileBlueprint} from '../src/service/index.mjs';
import {commerceFixture} from '../src/platform/families/trade-presets.mjs';
import {editCommerceCart} from '../src/platform/families/commerce-model.mjs';
test('all nine curated trade presets, two modes, tagged envelope and exact replay',()=>{
 for(const preset of TRADE_PRESETS)for(const mode of ['light','dark']){
  const r=assembleTradeWorkspace({preset:preset.id,mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(r.value.envelope.kind,preset.kind);
  assert.deepEqual(assembleTradeWorkspace(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);assert.equal(compileBlueprint(r.value.baseBlueprint).ok,true);
 }
 assert.equal(TRADE_PRESETS.length,9);
});
test('domain isolation and local cart replay',()=>{
 const next=editCommerceCart(commerceFixture,{variantId:'navy-s',quantity:2});
 const r=assembleTradeWorkspace({version:1,kind:'commerce',mode:'dark',input:next});assert.equal(r.ok,true,JSON.stringify(r.errors));
 for(const q of [null,{preset:'missing',mode:'light'},{...r.value.envelope,kind:'ledger'},{...r.value.envelope,kind:'__proto__'},{preset:'product',mode:'light',extra:true}])assert.equal(assembleTradeWorkspace(q).errors[0].code,'BAD_REQUEST');
});
