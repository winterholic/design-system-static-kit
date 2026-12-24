import test from 'node:test';
import assert from 'node:assert/strict';
import {renderChartPreset} from '@winterholic/design-system-static-kit/service';
import {chartChoices,chartSelection,defaultChartSpecimen,editChartSpecimen} from './chart-studio.mjs';
test('all registered chart presets can be edited and replayed with exact Core renderer bytes',()=>{
 const choices=chartChoices();assert.equal(choices.length,44);
 for(const c of choices){
  const initial=defaultChartSpecimen(c.id);assert.ok(initial.ok,c.id+': '+initial.reason);
  const spec=JSON.parse(initial.files['blueprint.json']);
  assert.deepEqual(editChartSpecimen(spec),initial,c.id);
  const original=renderChartPreset(c.id,spec.data);assert.ok(original.ok,c.id);
  assert.ok(initial.files['index.html'].includes(original.value.html),c.id);
  spec.data.title='검증 제목';
  const edited=editChartSpecimen(spec);assert.ok(edited.ok,c.id+': '+edited.reason);
  assert.match(edited.files['index.html'],/검증 제목/);
  assert.notEqual(edited.files['index.html'],initial.files['index.html']);
 }
});
test('invalid selection, cross-kind data and invalid series do not produce files',()=>{
 assert.equal(chartSelection(new URLSearchParams('preset=unknown')),null);
 assert.equal(chartSelection(new URLSearchParams('preset=a&preset=b')),null);
 const initial=defaultChartSpecimen('chart-preset:erp-quarterly-revenue');assert.ok(initial.ok);
 const spec=JSON.parse(initial.files['blueprint.json']);
 for(const bad of [{...spec,extra:true},{...spec,data:{...spec.data,kind:'donut'}},{...spec,data:{...spec.data,series:[]}},{...spec,data:{...spec.data,title:'x'.repeat(50000)}}]){
  const r=editChartSpecimen(bad);assert.equal(r.ok,false);assert.equal(r.files,undefined);
 }
});
