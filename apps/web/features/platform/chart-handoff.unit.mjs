import test from 'node:test';
import assert from 'node:assert/strict';
import {studioForChartPreset} from './chart-handoff.mjs';
import {writeState,readState,requestOf} from './assemble-state.ts';
import {listMaterials} from '@winterholic/design-system-static-kit/service';

test('chart-only link exactly matches the general Studio URL writer for every registered chart',()=>{
  const result=listMaterials({kind:'chart-preset',limit:200});
  assert.equal(result.ok,true);
  assert.ok(result.value.items.length>=44);
  for(const item of result.value.items){
    const href=studioForChartPreset(item.id);
    assert.equal(href,writeState({purpose:'work-dashboard',layout:'dashboard-grid',chartPreset:item.id.slice('chart-preset:'.length),step:'content'}));
    const state=readState(new URL(href,'http://localhost').searchParams);
    assert.equal(state.chartPreset,item.id.slice('chart-preset:'.length));
    assert.equal(state.step,'content');
    assert.ok(requestOf(state,1));
  }
  for(const bad of ['', 'chart-preset:', 'chart-preset:bad?x=1','chart-preset:'+ 'a'.repeat(65),'palette:static-kit',null]) assert.equal(studioForChartPreset(bad),writeState({step:'purpose'}));
});
