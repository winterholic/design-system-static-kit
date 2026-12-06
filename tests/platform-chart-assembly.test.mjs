import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign, compileBlueprint, getSchema} from '../src/service/index.mjs';
import {validateBlueprint} from '../src/validate.mjs';
import {chartPresetMaterials} from '../src/materials/chart-presets.mjs';
import {CHART_PLATFORM_KINDS} from '../src/catalog/chart-rules.mjs';
import {renderExtendedChart, validateChartPresetData, renderChartPreset} from '../src/render/chart-presets.mjs';
import {blueprintSchema} from '../src/catalog.mjs';

const request = charts => ({purpose: 'work-dashboard', pattern: 'dashboard-grid', candidates: 1, content: {charts}});
const include = ['html', 'css', 'standalone', 'blueprint'];
const walk = (n, kind) => n.kind === kind && n.type === 'chart' ? n : (n.children ?? []).map(c => walk(c, kind)).find(Boolean);
test('platform 2.7 chart grammar exposes every registered kind without changing the old schema', () => {
  const base = blueprintSchema();
  assert.equal(base['x-extensions']['2.7.0'], undefined);
  const schema = getSchema({target: 'component', type: 'chart', catalogVersion: '2.7.0'});
  assert.ok(schema.ok, JSON.stringify(schema.errors));
  for (const m of chartPresetMaterials) assert.ok(schema.value.properties.kind.enum.includes(m.ext.chartKind), m.id);
  assert.equal(CHART_PLATFORM_KINDS.length, 15);
});
test('platform chart assembly keeps actual bubble, gauge and box data and replays identical bytes', () => {
  const charts = [
    {preset: 'analytics-bubble-segments', title: 'Custom bubble', series: [{name: 'Actual', points: [{x: 2, y: 3, size: 4}, {x: 5, y: 6, size: 7}]}]},
    {preset: 'finance-gauge-risk', title: 'Custom gauge', series: [{name: 'Actual', values: [73]}]},
    {preset: 'finance-box-volatility', title: 'Custom box'},
  ];
  const result = assembleDesign(request(charts), {include});
  assert.ok(result.ok, JSON.stringify(result.errors));
  const out = result.value.candidates[0].value;
  for (const kind of ['bubble', 'gauge', 'box-plot']) {
    assert.ok(out.standalone.includes('data-renderer-kind="' + kind + '"'), kind);
    assert.ok(walk(out.blueprint.tree, kind), kind);
  }
  assert.equal(walk(out.blueprint.tree, 'gauge').series[0].values[0], 73);
  assert.equal(walk(out.blueprint.tree, 'bubble').series[0].points[1].size, 7);
  const replay = compileBlueprint(JSON.parse(JSON.stringify(out.blueprint)), {include: ['html', 'css']});
  assert.ok(replay.ok, JSON.stringify(replay.errors));
  assert.equal(replay.value.html, out.standalone);
  assert.equal(replay.value.css, out.css);
  const invalid = structuredClone(out.blueprint);
  walk(invalid.tree, 'gauge').series[0].values = [101];
  assert.equal(validateBlueprint(invalid).valid, false);
  const legacy = structuredClone(out.blueprint);
  legacy.catalogVersion = '2.6.0'; delete legacy.materials;
  assert.ok(validateBlueprint(legacy).errors.some(e => e.code === 'ENUM' && e.path.endsWith('.kind')));
});
test('page chart options survive the planner and malformed inputs receive diagnostics', () => {
  const r = assembleDesign(request([{preset: 'finance-monthly-close', title: 'Custom close', xLabel: 'Period', yLabel: 'Balance', grid: 'horizontal', legend: 'bottom', labels: 'none', axis: {min: 0, max: 100}}]), {include});
  assert.ok(r.ok, JSON.stringify(r.errors));
  const n = walk(r.value.candidates[0].value.blueprint.tree, 'line');
  assert.equal(n.xLabel, 'Period'); assert.equal(n.yLabel, 'Balance'); assert.equal(n.axis.max, 100); assert.equal(n.grid, 'horizontal');
  for (const charts of [{}, [{preset: 2}], [{preset: 'finance-monthly-close', categories: {}}], [{preset: 'finance-monthly-close', kind: 'pie'}], [{preset: 'finance-monthly-close', arbitrary: 1}]]) {
    const bad = assembleDesign(request(charts));
    assert.equal(bad.ok, false, JSON.stringify(charts));
    assert.ok(bad.errors.some(e => e.code === 'P_PAGE_CHART'), JSON.stringify(bad.errors));
  }
});

test('chart contract returns diagnostics instead of throwing on malformed series', () => {
  for (const series of [[null], [1], [{name: 'A', values: {}}], [{name: 'A', values: ['bad']}], [{name: 'A', values: [1]}, null]]) {
    const errors = validateChartPresetData('progress-chart', {categories: ['A'], series});
    assert.ok(errors.length, JSON.stringify(series));
  }
  const malformed = renderChartPreset('chart-preset:finance-monthly-close', {series: [null]});
  assert.ok(malformed.errors.length);
});
test('combination chart validates and draws independent axes and signed bars', () => {
  const chart = {kind: 'combination', title: 'Dual', categories: ['A', 'B'], series: [
    {name: 'Bars', mark: 'bar', values: [0, 5]},
    {name: 'Line', mark: 'line', values: [1000, 2000]},
  ], axis: {min: 0, max: 10}};
  assert.deepEqual(validateChartPresetData(chart.kind, chart), []);
  const invalid = structuredClone(chart);
  invalid.series.push({name: 'Unknown', mark: 'other', values: [1, 2]});
  assert.ok(validateChartPresetData(chart.kind, invalid).some(e => e.code === 'CHART_SHAPE'));
  const negative = structuredClone(chart);
  negative.series[0].values[0] = -5;
  assert.ok(validateChartPresetData(chart.kind, negative).some(e => e.code === 'CHART_AXIS'));
  delete negative.axis;
  assert.deepEqual(validateChartPresetData(chart.kind, negative), []);
  const signed = renderExtendedChart(negative, 'dual');
  assert.match(signed, /data-series="0"[^>]*height="[1-9][0-9.]*"/);
  const zero = renderExtendedChart(chart, 'zero');
  assert.match(zero, /data-series="0"[^>]*height="0"/);
});
test('zero chart marks and small progress values preserve actual proportions', () => {
  const chart = {kind: 'progress-chart', title: 'Progress', categories: ['A', 'B'], series: [{name: 'Actual', values: [1, 100]}]};
  const html = renderExtendedChart(chart, 'progress');
  const widths = [...html.matchAll(/data-series="\d+"[^>]*width="([\d.]+)"/g)].map(m => Number(m[1]));
  assert.equal(widths.length, 2);
  assert.ok(Math.abs(widths[0] / widths[1] - .01) < .001);
  const grouped = renderExtendedChart({kind: 'grouped-bar', categories: ['A'], series: [{name: 'A', values: [0]}, {name: 'B', values: [10]}]}, 'grouped');
  assert.match(grouped, /data-series="0"[^>]*height="0"/);
  const pie = renderExtendedChart({kind: 'pie', categories: ['A', 'B'], series: [{name: 'A', values: [100, 0]}]}, 'pie');
  assert.equal((pie.match(/data-slice=/g) ?? []).length, 1);
  assert.match(pie, /A100 100 0 1 1 120 220A100 100 0 1 1 120 20Z/);
});

test('bubble coordinates respect explicit axes and marker area stays proportional', () => {
  const chart = {kind: 'bubble', title: 'Bubble', series: [{name: 'Segments', points: [{x: 2, y: 3, size: 1}, {x: 8, y: 9, size: 10000}]}], axis: {xMin: 0, xMax: 10, yMin: 0, yMax: 10}};
  assert.deepEqual(validateChartPresetData(chart.kind, chart), []);
  for (const axis of [{xMax: 7}, {yMin: 4}, {xMin: 10, xMax: 0}, {yMax: '10'}]) {
    assert.ok(validateChartPresetData(chart.kind, {...chart, axis}).some(e => e.code === 'CHART_AXIS'), JSON.stringify(axis));
  }
  const marks = html => [...html.matchAll(/data-bubble-size="[\d.]+" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map(m => m.slice(1).map(Number));
  const narrow = marks(renderExtendedChart(chart, 'bubble'));
  const wide = marks(renderExtendedChart({...chart, axis: {...chart.axis, xMax: 20}}, 'bubble-wide'));
  assert.equal(narrow.length, 2);
  assert.ok(wide[1][0] < narrow[1][0]);
  assert.ok(Math.abs(narrow[0][2] / narrow[1][2] - .01) < .001);
});

test('extended cartesian charts render scroll in a keyboard-focusable 600px plot', () => {
  const kinds = ['grouped-bar', 'normalized-stacked-bar', 'multi-line', 'step-line', 'stacked-area', 'combination', 'bubble'];
  for (const kind of kinds) {
    const preset = chartPresetMaterials.find(m => m.ext.chartKind === kind);
    const html = renderChartPreset(preset.id, {responsive: 'scroll'});
    assert.equal(typeof html, 'string', kind);
    assert.match(html, /data-responsive="scroll"/, kind);
    assert.match(html, /class="kit-chart-scroll" data-layout-scroll tabindex="0"/, kind);
    assert.match(html, /viewBox="0 0 600 \d+"/, kind);
  }
  const gauge = renderChartPreset('chart-preset:finance-gauge-risk', {responsive: 'scroll'});
  assert.ok(gauge.errors.some(e => e.code === 'CHART_OPTION'));
});
test('extended chart attributes reflect grid and explicit single-series legend', () => {
  const pie = renderChartPreset('chart-preset:marketing-channel-pie');
  assert.match(pie, /data-grid="none"/);
  const step = renderChartPreset('chart-preset:finance-step-rate', {legend: 'right'});
  assert.match(step, /data-legend="right"/);
  assert.match(step, /class="kit-legend"/);
});

test('value labels are no longer ignored by stacked and multi-series charts', () => {
  for (const kind of ['normalized-stacked-bar', 'multi-line', 'stacked-area', 'combination']) {
    const preset = chartPresetMaterials.find(m => m.ext.chartKind === kind);
    const none = renderChartPreset(preset.id, {labels: 'none'});
    const values = renderChartPreset(preset.id, {labels: 'values'});
    const last = renderChartPreset(preset.id, {labels: 'last'});
    assert.equal(typeof values, 'string', kind);
    const count = html => (html.match(/class="ch-v"/g) ?? []).length;
    assert.equal(count(none), 0, kind);
    assert.ok(count(values) > 0, kind);
    assert.ok(count(last) > 0 && count(last) <= count(values), kind);
    assert.equal(values, renderChartPreset(preset.id, {labels: 'values'}), kind);
  }
});
