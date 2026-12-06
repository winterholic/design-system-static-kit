import test from 'node:test';
import assert from 'node:assert/strict';
import {readState, requestOf, writeState} from './assemble-state.ts';
import {CHART_SAMPLE, withChartPreset, chartComparisonState} from './chart-compare.mjs';
import {studioForChartPreset} from '../materials/studio-link.ts';
import * as service from '@winterholic/design-system-static-kit/service';
import {assembleDesign} from '@winterholic/design-system-static-kit/service';
import {listAllMaterials, materialReadService} from './material-library.mjs';

const state = readState(new URLSearchParams('purpose=work-dashboard&layout=dashboard-grid&mode=dark&c_title=Comparison'));
const restore = href => readState(new URL(href, 'http://localhost').searchParams);
test('common chart comparison and Studio handoff reproduce exactly the same request', () => {
  const id = 'chart-preset:finance-monthly-close';
  const selected = chartComparisonState(state, id);
  const actual = requestOf(restore(writeState({...selected, step: 'content'})));
  assert.deepEqual(actual, withChartPreset(requestOf(state), id));
  assert.deepEqual(actual.content.charts[0], {preset: id, ...CHART_SAMPLE});
});
test('preset-specific comparison and catalog links preserve the registered sample', () => {
  const id = 'chart-preset:analytics-cohort-scatter';
  const request = requestOf(restore(writeState(chartComparisonState(state, id, 'preset'))));
  assert.deepEqual(request.content.charts, [{preset: id}]);
  assert.equal(request.mode, 'dark');
  const catalog = requestOf(restore(studioForChartPreset(id)));
  assert.equal(catalog.pattern, 'dashboard-grid');
  assert.deepEqual(catalog.content.charts, [{preset: id}]);
  const result = assembleDesign(catalog, {include: ['standalone']});
  assert.ok(result.ok, JSON.stringify(result.errors));
  assert.match(result.value.candidates[0].value.standalone, /data-kind="scatter"/);
});

test('chart preset enumeration and detail use the actual public material service', () => {
  const source = materialReadService('chart-preset');
  assert.equal(source.list, 'listMaterials');
  assert.equal(source.detail, 'getMaterial');
  assert.equal(materialReadService('palette').list, 'listPlatformMaterials');
  assert.equal(materialReadService('type-system').detail, 'getPlatformMaterial');
  const choices = listAllMaterials(q => service[source.list](q), 'chart-preset');
  assert.ok(choices.length >= 44, 'registered chart presets must be available to Explore and Studio');
  assert.equal(new Set(choices.map(item => item.id)).size, choices.length);
  for (const id of ['chart-preset:marketing-channel-roas', 'chart-preset:analytics-traffic-lines']) {
    assert.ok(choices.some(item => item.id === id));
    const detail = service[source.detail]({id});
    assert.ok(detail.ok, JSON.stringify(detail.errors));
    assert.ok(detail.value.examples?.length);
    const out = assembleDesign(withChartPreset({purpose:'work-dashboard',candidates:1},id));
    assert.ok(out.ok, JSON.stringify(out.errors));
  }
});
