import test from 'node:test';
import assert from 'node:assert/strict';
import {inventoryAdjustment,inventoryRuntimeFor,INVENTORY_PURPOSE} from '../src/platform/families/inventory-adjustment.mjs';
import {assembleComponents,assembleDesign,compileBlueprint} from '../src/service/index.mjs';
const example=inventoryAdjustment.example;
const item=(content=example.content,props=example.props)=>({purpose:INVENTORY_PURPOSE,visual:'family:soft',id:'inventory-a',variant:{},props,content});
test('public standalone includes purpose, disabled-until-attached controls and scoped runtime',()=>{
 const r=assembleComponents({context:'dashboard',items:[item()]});
 assert.equal(r.ok,true,JSON.stringify(r.errors));
 assert.match(r.value.html,/data-purpose="table.inventory-adjustment"/);
 assert.match(r.value.html,/data-inv-edit disabled/);
 assert.match(r.value.script,/kit-inventory-preview-change/);
 assert.match(r.value.css,/--pf-cell-pad/);
 assert.equal(inventoryRuntimeFor(['purpose:table.business']),'');
});
test('empty and ready row-state must agree; invalid input is rejected',()=>{
 const empty=assembleComponents({context:'dashboard',items:[item({title:'빈 재고',rows:[]},{state:'empty'})]});
 assert.equal(empty.ok,true,JSON.stringify(empty.errors));
 assert.match(empty.value.html,/조정할 재고가 없습니다/);
 for(const x of [item({title:'빈 재고',rows:[]}),item(example.content,{state:'empty'}),item({title:'없음'}),item({title:'잘못된 재고',rows:[{...example.content.rows[0],quantity:121}]})]){
  assert.equal(assembleComponents({context:'dashboard',items:[x]}).ok,false);
 }
});
test('ERP work slot uses actual purpose and exported page replays in light and dark',()=>{
 for(const mode of ['light','dark']){
  const {visual,...component}=item();
  const r=assembleDesign({purpose:'work-dashboard',pattern:'erp-workspace',mode,candidates:1,content:{title:'센터 조정'},components:[{...component,slot:'work'}]},{include:['standalone','css','blueprint']});
  assert.equal(r.ok,true,JSON.stringify(r.errors));
  const v=r.value.candidates[0].value;
  assert.match(v.standalone,/data-purpose="table.inventory-adjustment"/);
  assert.match(v.standalone,/kit-inventory-preview-change/);
  assert.match(v.standalone,/RM-4812/);
  const replay=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,v.standalone);assert.equal(replay.value.css,v.css);
 }
});
