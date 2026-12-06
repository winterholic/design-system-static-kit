import test from 'node:test';
import assert from 'node:assert/strict';
import {readState, requestOf, writeState} from './assemble-state.ts';
import {CHART_SAMPLE, withChartPreset, chartComparisonState} from './chart-compare.mjs';
import {studioForChartPreset} from '../materials/studio-link.ts';
import {assembleDesign} from '@winterholic/design-system-static-kit/service';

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
