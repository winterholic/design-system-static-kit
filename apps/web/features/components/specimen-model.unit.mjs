import test from 'node:test';
import assert from 'node:assert/strict';
import {specimenGeometry, specimenPage, legacySpecimenGroups} from './specimen-model.mjs';

test('geometry distinguishes small controls from wide data and mobile', () => {
  assert.equal(specimenGeometry('button-control'), 'compact');
  assert.equal(specimenGeometry('input-control'), 'control');
  assert.equal(specimenGeometry('chart-preset:erp-revenue'), 'wide');
  assert.equal(specimenGeometry('data-table'), 'wide');
  assert.equal(specimenGeometry('purpose:mobile.action'), 'mobile');
  assert.equal(specimenGeometry('card-surface'), 'card');
});
test('bounded pages cover every specimen without overlap', () => {
  const rows = Array.from({length: 11}, (_, i) => i);
  for (const geometry of ['wide','compact']) {
    const seen = [];
    for (let page = 0; ; page++) {
      const result = specimenPage(rows, page, geometry);
      assert.ok(result.items.length <= (geometry === 'wide' ? 2 : 4));
      seen.push(...result.items);
      if (result.end === result.total) break;
    }
    assert.deepEqual(seen, rows);
  }
});
test('all registered axes are reachable on the appropriate tab', () => {
  const view = {variantGroups: ['appearance','content','density','size','state'].map(name => ({name,values:['a','b']}))};
  assert.deepEqual(legacySpecimenGroups(view,'variants').map(x=>x.axis), ['appearance','content']);
  assert.deepEqual(legacySpecimenGroups(view,'sizes').map(x=>x.axis), ['density','size']);
  assert.deepEqual(legacySpecimenGroups(view,'states').map(x=>x.axis), ['state']);
  assert.equal(legacySpecimenGroups({variants:[{id:'simple'}]},'variants')[0].source, 'path');
});
