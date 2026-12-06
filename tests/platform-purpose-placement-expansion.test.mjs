import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign, compileBlueprint} from '../src/service/index.mjs';
import {getPurposeFamily} from '../src/platform/families/index.mjs';

const component = purpose => {
  const {example} = getPurposeFamily(purpose);
  return {purpose, ...structuredClone(example)};
};
const run = (components, extra = {}) => assembleDesign({purpose: 'work-dashboard', pattern: 'dashboard-grid', candidates: 1, components, ...extra}, {include: ['blueprint', 'standalone', 'css']});
test('inline progress can occupy dashboard supporting content without deleting a chart', () => {
  const item = component('purpose:feedback.progress');
  const result = run([item], {content: {charts: [{preset: 'finance-monthly-close'}]}});
  assert.ok(result.ok, JSON.stringify(result.errors));
  const value = result.value.candidates[0].value;
  assert.ok(value.blueprint.materials.purposes.some(p => p.id === item.purpose));
  assert.match(value.standalone, /data-kind="line"/);
  const replay = compileBlueprint(value.blueprint, {include: ['html', 'css']});
  assert.ok(replay.ok, JSON.stringify(replay.errors));
  assert.equal(replay.value.html, value.standalone);
});
test('explicit dashboard supporting region accepts inline information', () => {
  const item = {...component('purpose:info.status-badge'), slot: 'insights'};
  const result = run([item], {content: {charts: [{preset: 'finance-monthly-close'}]}});
  assert.ok(result.ok, JSON.stringify(result.errors));
  assert.ok(result.value.candidates[0].value.blueprint.materials.purposes.some(p => p.id === item.purpose));
});

test('single implicit dashboard purpose card can reuse a legal grid instead of requiring a second item', () => {
  const item = component('purpose:card.status');
  const result = run([item], {content: {kpis: [{label: 'A', value: '1'}, {label: 'B', value: '2'}]}});
  assert.ok(result.ok, JSON.stringify(result.errors));
  const value = result.value.candidates[0].value;
  assert.ok(value.blueprint.materials.purposes.some(p => p.id === item.purpose));
  assert.match(value.standalone, /data-purpose="card.status"/);
});
