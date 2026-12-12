import test from 'node:test';
import assert from 'node:assert/strict';
import {pivotPageRequest} from '../src/platform/families/pivot-page-adapter.mjs';
import {inventoryComparison,revenueComparison} from './fixtures/pivot-page-fixtures.mjs';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';

test('reuse analytic material without corrupting zero, missing, partial or totals',()=>{
  const r=pivotPageRequest(inventoryComparison), t=r.components[0];
  assert.equal(t.props.state,'partial'); assert.equal(t.props.sortable,false);
  assert.deepEqual(t.content.columns.map(x=>x.kind),[undefined,'text','text','text','text']);
  assert.equal(t.content.rows[0]['pivot-1'],'0');
  assert.equal(t.content.rows[1]['pivot-0'],'— · 미측정 1건');
  assert.equal(t.content.rows[0]['pivot-2'],'— · 기록 없음 1칸');
  assert.equal(t.content.rows[1]['pivot-1'],'5 · 미측정 1건');
  assert.equal(t.content.totals['pivot-total'],'15 · 미측정 2건 · 기록 없음 2칸');
  assert.equal(r.content.kpis[1].value,'4');
  assert.deepEqual(r,pivotPageRequest({...inventoryComparison,records:[...inventoryComparison.records].reverse()}));
});
test('complete observations keep numeric columns and signed totals',()=>{
  const r=pivotPageRequest(revenueComparison),t=r.components[0];
  assert.equal(t.props.state,'ready');
  assert.deepEqual(t.content.columns.slice(1).map(x=>x.kind),['number','number','number']);
  assert.equal(t.content.totals['pivot-total'],1500);
  assert.equal(t.content.rows[1]['pivot-0'],0);
  assert.equal(t.content.rows[0]['pivot-1'],-1000);
});
test('reject unsupported width rather than truncating; all missing is not empty numeric zero',()=>{
  assert.throws(()=>pivotPageRequest({...inventoryComparison,columns:Array.from({length:7},(_,i)=>({id:'c'+i,label:'월 '+i})),records:[]}),RangeError);
  assert.throws(()=>pivotPageRequest(inventoryComparison,{mode:'other'}),TypeError);
  const r=pivotPageRequest({...inventoryComparison,records:[]});
  assert.equal(r.content.kpis[0].value,'—');
  assert.equal(r.components[0].content.totals['pivot-total'],'— · 기록 없음 6칸');
});
test('D02 and D08 actual dashboard assembly and exported Blueprint byte replay',()=>{
 for(const fixture of [inventoryComparison,revenueComparison])for(const mode of ['light','dark']){
  const r=assembleDesign(pivotPageRequest(fixture,{mode}),{include:['standalone','css','blueprint']});
  assert.equal(r.ok,true,JSON.stringify(r.errors));
  const v=r.value.candidates[0].value;
  assert.match(v.standalone,/data-purpose="table\.analytic"/);
  assert.match(v.standalone,/<tfoot>/);
  assert.ok(v.standalone.includes(fixture.rows[0].label));
  assert.ok(v.standalone.includes('관측 합계'));
  if(fixture===inventoryComparison){assert.ok(v.standalone.includes('미측정 1건'));assert.ok(v.standalone.includes('기록 없음 1칸'));}
  const replay=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,v.standalone);assert.equal(replay.value.css,v.css);
 }
});
