import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDetailView,exportCatalogDetail} from '../components/material-detail.mjs';
import {composeLayout,candidatesForSlot} from './layout-composition.mjs';
test('layout composition preserves baseline HTML and exact replay; changed content reaches output',()=>{
 const base=exportCatalogDetail(catalogDetailView('layout:equal-grid'),{});
 assert.ok(base.ok,base.reason);
 const b=JSON.parse(base.files['blueprint.json']);
 const r=composeLayout(b);assert.ok(r.ok,JSON.stringify(r.errors));
 assert.equal(r.value.files['index.html'],base.files['index.html']);
 const next=structuredClone(b);const item=next.fills.find(f=>typeof f.content?.title==='string');assert.ok(item);item.content.title='슬롯 편집 검증';
 const changed=composeLayout(next);assert.ok(changed.ok,JSON.stringify(changed.errors));
 assert.match(changed.value.files['index.html'],/슬롯 편집 검증/);
 assert.deepEqual(composeLayout(JSON.parse(changed.value.files['blueprint.json'])),changed);
});
test('slot counts, foreign materials and extra keys refuse without output',()=>{
 const b=JSON.parse(exportCatalogDetail(catalogDetailView('layout:equal-grid'),{}).files['blueprint.json']);
 for(const bad of [{...b,fills:[]},{...b,fills:[...b.fills,{slot:'unregistered',purpose:'purpose:card.feature'}]},{...b,fills:[{...b.fills[0],purpose:'purpose:unregistered'}]},{...b,css:'body{}'},{...b,fills:Array(49).fill(b.fills[0])}]){
  const r=composeLayout(bad);assert.equal(r.ok,false);assert.equal(r.value,undefined);
 }
 assert.deepEqual(candidatesForSlot({accepts:['group:card']},[{id:'purpose:card.feature',group:'card'},{id:'purpose:button.primary',group:'button'}]).map(x=>x.id),['purpose:card.feature']);
});
