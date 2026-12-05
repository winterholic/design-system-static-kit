import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyTypeCatalogHref, normalizeTypeSelection, toggleTypeSelection, typeCatalogHref, typeCatalogMode, typeCatalogPage, TYPE_CATALOG_PAGE_SIZE} from './type-catalog-state.mjs';

test('typography compare restores only valid unique systems and never selects more than four', () => {
  const valid = new Set(['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(normalizeTypeSelection('a,b,a,unknown,c,d,e', valid), ['a', 'b', 'c', 'd']);
  assert.deepEqual(toggleTypeSelection(['a', 'b', 'c', 'd'], 'e'), ['a', 'b', 'c', 'd']);
  assert.deepEqual(toggleTypeSelection(['a', 'b', 'c', 'd'], 'c'), ['a', 'b', 'd']);
});

test('typography catalog URL patches preserve unrelated comparison and filter state', () => {
  assert.equal(typeCatalogHref('with=a%2Cb&sample=commerce&q=bank&family=finance&page=2', {page: 1}), '/materials/typography?with=a%2Cb&sample=commerce&q=bank&family=finance');
});

test('typography catalog pages are clamped and initial catalog batches stay at 24 or fewer', () => {
  assert.equal(TYPE_CATALOG_PAGE_SIZE, 24);
  assert.equal(typeCatalogPage('99', 2), 2);
  assert.equal(typeCatalogPage('nope', 2), 1);
});

test('legacy preset links redirect to the mapped specimen and keep the other query values', () => {
  const query = new URLSearchParams('preset=marketing&webfonts=1&mode=dark&with=doc-essay&with=tech-erp');
  const target = legacyTypeCatalogHref(query);
  assert.equal(target, '/materials/typography?webfonts=1&mode=dark&with=doc-essay&with=tech-erp&system=mkt-launch');
  assert.equal(query.get('preset'), 'marketing');
  assert.equal(legacyTypeCatalogHref(new URLSearchParams('preset=constructor')), null);
  assert.equal(legacyTypeCatalogHref(new URLSearchParams('system=mkt-launch')), null);
});

test('typography mode keeps default light implicit and records an explicit light or dark choice', () => {
  assert.deepEqual(typeCatalogMode(new URLSearchParams()), {mode: 'light', explicit: false});
  assert.deepEqual(typeCatalogMode(new URLSearchParams('mode=light')), {mode: 'light', explicit: true});
  assert.deepEqual(typeCatalogMode(new URLSearchParams('mode=dark')), {mode: 'dark', explicit: true});
  assert.deepEqual(typeCatalogMode(new URLSearchParams('mode=invalid')), {mode: 'light', explicit: false});
});
