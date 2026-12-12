import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {getPurposeFamily,renderPurposeFamily} from '../src/platform/families/index.mjs';
import {platformEnv} from '../src/platform/compile.mjs';

const family = getPurposeFamily('purpose:table.business');
const make = (state='ready') => {
  const example=structuredClone(family.example);
  if(state!=='ready') {
    example.variant.toolbar='none';
    Object.assign(example.props,{state,sortable:false,selectable:false});
    Object.assign(example.content,{rows:[],selected:[],message:'조회 결과가 없습니다'});
  }
  return example;
};
const page = example => assembleDesign({purpose:'work-dashboard',pattern:'erp-workspace',candidates:1,
  content:{title:'재고 운영'},components:[{purpose:family.id,slot:'work',...example}]},
  {include:['standalone','css','blueprint']});
test('ERP listing with a bound business table satisfies its actual page requirement and replays',()=>{
  for(const state of ['ready','empty']){
    const result=page(make(state));
    assert.equal(result.ok,true,JSON.stringify(result.errors));
    const value=result.value.candidates[0].value;
    assert.match(value.standalone,/data-purpose="table\.business"/);
    if(state==='empty')assert.match(value.standalone,/조회 결과가 없습니다/);
    const replay=compileBlueprint(JSON.parse(JSON.stringify(value.blueprint)),{include:['html','css']});
    assert.equal(replay.ok,true,JSON.stringify(replay.errors));
    assert.equal(replay.value.html,value.standalone);
    assert.equal(replay.value.css,value.css);
    // A marker alone must never satisfy the listing rule.
    const broken=structuredClone(value.blueprint);
    broken.materials.purposes=[];
    assert.equal(compileBlueprint(broken,{include:['html']}).ok,false);
    const wrong=structuredClone(value.blueprint);
    wrong.materials.purposes[0].id='purpose:card.kpi';
    assert.equal(compileBlueprint(wrong,{include:['html']}).ok,false);
  }
});
test('empty rows are explicit and permitted only in non-row business table states',()=>{
  const env=platformEnv(),visual='family:soft',render=example=>renderPurposeFamily(env,family.id,{visual,...example});
  const ready=make();
  assert.equal(render({...ready,content:{...ready.content,rows:[]}}).ok,false);
  const empty=make('empty');
  assert.equal(render(empty).ok,true,JSON.stringify(render(empty).errors));
  const missing=structuredClone(empty);delete missing.content.rows;
  assert.equal(render(missing).ok,false);
  assert.equal(render({...empty,content:{...empty.content,rows:null}}).ok,false);
  assert.equal(render({...empty,props:{...empty.props,sortable:true}}).ok,false);
});
