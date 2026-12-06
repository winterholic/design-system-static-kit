import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign, compileBlueprint, getSchema} from '../src/service/index.mjs';
import {validateBlueprint} from '../src/validate.mjs';
import {chartPresetMaterials} from '../src/materials/chart-presets.mjs';
import {CHART_PLATFORM_KINDS} from '../src/catalog/chart-rules.mjs';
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
