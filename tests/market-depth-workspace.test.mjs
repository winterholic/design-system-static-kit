import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeMarketDepth,planMarketDepth,estimateLimitOrder} from '../src/platform/families/market-depth-model.mjs';
import {assembleMarketDepth,replayMarketDepth} from '../src/platform/families/market-depth-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {marketFixture as f,unavailableMarket,oneSidedMarket} from './fixtures/market-depth-fixtures.mjs';
test('bounded recorded book, cumulative volume, exact integer notional and no invented prices',()=>{
 const p=planMarketDepth(f);assert.deepEqual([p.bestBid,p.bestAsk,p.spread,p.lastTrade],[50100,50200,100,50200]);assert.deepEqual(p.bids.map(x=>x.cumulative),[120,460,640]);assert.deepEqual(p.asks.map(x=>x.cumulative),[80,290,440]);
 assert.equal(estimateLimitOrder(f,{side:'buy',price:50200,quantity:3}).notional,150600);
 assert.equal(planMarketDepth(oneSidedMarket).spread,null);assert.equal(planMarketDepth(unavailableMarket).lastTrade,null);
 assert.throws(()=>estimateLimitOrder(unavailableMarket,{side:'buy',price:50200,quantity:3}),/호가 기록/);
 assert.throws(()=>estimateLimitOrder(f,{side:'buy',price:50201,quantity:3}),/가격 단위/);
 assert.throws(()=>normalizeMarketDepth({...f,bids:[{price:50200,quantity:1}]}),/Crossed/);
 assert.throws(()=>normalizeMarketDepth({...f,bids:f.bids.slice().reverse()}),/unsorted/);
 assert.throws(()=>normalizeMarketDepth({...f,trades:[{...f.trades[0],time:'14:31:00'}]}),/trade/);
 assert.throws(()=>normalizeMarketDepth({...unavailableMarket,bids:f.bids}),/unavailable/);
});
test('real Core assembly and versioned replay for delayed, one sided and unavailable books',()=>{
 for(const x of [f,oneSidedMarket,unavailableMarket])for(const mode of ['light','dark']){
  const r=assembleMarketDepth(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayMarketDepth(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
 }
 const c=spawnSync(process.execPath,['scripts/generate-market-depth-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
});
