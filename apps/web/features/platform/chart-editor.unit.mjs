import test from 'node:test';
import assert from 'node:assert/strict';
import {chartEditorValues, patchChartEditorValue} from './chart-editor.mjs';

const sample = JSON.stringify({title: 'Default', categories: ['A', 'B'], series: [{name: 'Sales', values: [1, 2]}], axis: {min: 0, max: 100}});
test('preset-only handoff displays registered defaults without expanding the URL payload', () => {
  assert.deepEqual(chartEditorValues('', sample), JSON.parse(sample));
  const next = patchChartEditorValue('', 'title', 'New');
  assert.deepEqual(JSON.parse(next), {title: 'New'});
  assert.deepEqual(chartEditorValues(next, sample), {...JSON.parse(sample), title: 'New'});
});
test('partial overrides retain series and preserve explicit axis replacement', () => {
  const entered = '{"axis":{"max":80},"series":[{"name":"Real","values":[3,4]}]}';
  const current = chartEditorValues(entered, sample);
  assert.deepEqual(current.axis, {max: 80});
  assert.deepEqual(current.series[0].values, [3,4]);
  assert.deepEqual(JSON.parse(patchChartEditorValue(entered, 'unit', 'USD')), {...JSON.parse(entered), unit: 'USD'});
});
test('malformed overrides cannot be silently replaced with defaults', () => {
  for (const invalid of ['{', '[]', 'null']) {
    assert.equal(chartEditorValues(invalid, sample), null);
    assert.equal(patchChartEditorValue(invalid, 'title', 'New'), null);
  }
});
