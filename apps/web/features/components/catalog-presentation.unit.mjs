import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG_CATEGORIES} from './catalog-model.mjs';
import {CATALOG_NAV_GROUPS, CATEGORY_DESCRIPTIONS, catalogPresentation} from './catalog-presentation.mjs';

test('grouped navigation retains every catalog category exactly once and has a description', () => {
  const ids = CATALOG_NAV_GROUPS.flatMap(group => group.ids);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort(), CATALOG_CATEGORIES.map(item => item.id).sort());
  for (const id of ids) assert.ok(CATEGORY_DESCRIPTIONS[id]);
});

test('exhibition geometry follows component purpose, not a universal card', () => {
  for (const [category, expected] of Object.entries({buttons: 'compact', inputs: 'control', data: 'wide', charts: 'chart', mobile: 'mobile', cards: 'card'})) {
    assert.equal(catalogPresentation({kind: 'purpose-family', relatedCategories: [category]}, category), expected);
  }
  assert.equal(catalogPresentation({kind: 'chart-preset', relatedCategories: []}), 'chart');
  assert.equal(catalogPresentation({kind: 'layout', relatedCategories: []}), 'wide');
  assert.equal(catalogPresentation({kind: 'purpose-family', relatedCategories: ['navigation', 'mobile']}, 'mobile'), 'mobile');
  assert.equal(catalogPresentation({kind: 'unknown', relatedCategories: []}), 'card');
});
