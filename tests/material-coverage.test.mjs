import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, existsSync} from 'node:fs';
import {catalogRegistry, CATEGORIES} from '../src/materials/index.mjs';
import {listPlatformMaterials, listCatalog} from '../src/service/index.mjs';
import {listAllMaterials} from '../apps/web/features/platform/material-library.mjs';

const run = () => execFileSync(process.execPath, ['scripts/materials/coverage.mjs'], {encoding: 'utf8'});

test('materials coverage output is byte deterministic and matches the checked-in machine report', () => {
  const first = run();
  const second = run();
  assert.equal(first, second);
  assert.equal(readFileSync('docs/evidence/materials/coverage.json', 'utf8'), first);
});

test('materials, attribute combinations, and complete presets remain separate registry counts', () => {
  const report = JSON.parse(run());
  const registry = catalogRegistry();
  const totals = report.totals;
  const registryCounts = registry.counts();
  assert.deepEqual(
    [totals.materials, totals.attributeCombinations, totals.completePresets],
    [registryCounts.materials, registryCounts.attributeCombinations, registryCounts.completePresets],
  );
  assert.ok(totals.materials !== totals.attributeCombinations);
  assert.ok(totals.materials !== totals.completePresets);
  assert.ok(totals.attributeCombinations !== totals.completePresets);
  assert.ok(totals.completePresets <= totals.materials);
});

test('every registry category appears once and category totals equal registry totals', () => {
  const report = JSON.parse(run());
  const registry = catalogRegistry();
  assert.deepEqual(report.categories.map(({id}) => id), [...CATEGORIES]);
  for (const key of ['materials', 'attributeCombinations', 'completePresets']) {
    assert.equal(report.categories.reduce((sum, category) => sum + category[key], 0), report.totals[key], key);
  }
  for (const status of ['missing', 'enum-only', 'implemented', 'verified']) {
    assert.equal(report.categories.reduce((sum, category) => sum + category.qualityCounts[status], 0), registry.counts().byQuality[status] ?? 0, status);
  }
  for (const category of report.categories) {
    assert.equal(Object.values(category.qualityCounts).reduce((sum, count) => sum + count, 0), category.materials, category.id);
  }
});

test('state and variant coverage is counted from declarations, while unsupported pass rates stay unconfirmed', () => {
  const report = JSON.parse(run());
  assert.ok(report.categories.some(category => category.verifiedCombinationCoverage.allowedCombinations > 0));
  assert.ok(report.categories.filter(category => category.verifiedCombinationCoverage.testedContracts > 0)
    .every(category => category.verifiedCombinationCoverage.evidence.length > 0));
  for (const category of report.categories) {
    assert.ok(category.variantCoverage.materialsWithVariants <= category.materials);
    assert.ok(category.stateCoverage.materialsWithStates <= category.materials);
    assert.equal(category.qualityInspection.passRate, null);
    assert.equal(category.qualityInspection.status, 'unconfirmed');
  }
});


test('coverage follows every registered palette and subtoken set through the unified color routes', () => {
  const manifest = JSON.parse(readFileSync('docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json', 'utf8'));
  const records = new Map(manifest.materials.map(record => [record.id, record]));
  const palettes = listAllMaterials(listPlatformMaterials, 'palette');
  const sets = listAllMaterials(listPlatformMaterials, 'subtoken-set');
  assert.ok(palettes.length >= 200);
  const proofs = manifest.provenance.webSurfaces;
  assert.equal(proofs['web:/materials/palettes'].materials, palettes.length);
  for (const key of ['web:/materials/color', 'web:/materials/palettes/[paletteId]']) {
    assert.equal(proofs[key].proven, true);
    assert.equal(proofs[key].materials, palettes.length + sets.length);
  }
  for (const {id} of [...palettes, ...sets]) {
    assert.ok(records.get(id)?.catalogSurfaces.includes('web:/materials/color'), id);
    assert.ok(records.get(id)?.detailSurfaces.includes('web:/materials/palettes/[paletteId]'), id);
  }
  for (const record of manifest.materials.filter(record => record.kind === 'palette' && record.registry === 'design')) {
    assert.ok(!record.catalogSurfaces.includes('web:/materials/palettes'), record.id);
  }
});

/**
 * Component catalog chunks and search index audit validator.
 * Detects missing inventory items, parity mismatches, chunk bounds, and duplicates.
 */
export function auditComponentCatalog({searchIndex, chunks, expectedInventory = []}) {
  const errors = [];

  const searchIds = searchIndex.map(m => m.id);
  const searchIdSet = new Set(searchIds);
  if (searchIdSet.size !== searchIds.length) {
    const dupes = searchIds.filter((id, i) => searchIds.indexOf(id) !== i);
    errors.push(`Duplicate ID in search index: ${[...new Set(dupes)].join(', ')}`);
  }

  const chunkIds = [];
  for (const [pageName, chunk] of Object.entries(chunks)) {
    if ((chunk.materials ?? []).length > 24) {
      errors.push(`Chunk ${pageName} exceeds 24 items (${chunk.materials.length})`);
    }
    for (const m of chunk.materials ?? []) {
      chunkIds.push(m.id);
    }
  }
  const chunkIdSet = new Set(chunkIds);
  if (chunkIdSet.size !== chunkIds.length) {
    const dupes = chunkIds.filter((id, i) => chunkIds.indexOf(id) !== i);
    errors.push(`Duplicate ID in chunks: ${[...new Set(dupes)].join(', ')}`);
  }

  if (searchIdSet.size !== chunkIdSet.size || ![...searchIdSet].every(id => chunkIdSet.has(id))) {
    const inSearchNotChunks = [...searchIdSet].filter(id => !chunkIdSet.has(id));
    const inChunksNotSearch = [...chunkIdSet].filter(id => !searchIdSet.has(id));
    if (inSearchNotChunks.length) errors.push(`In search index but missing in chunks: ${inSearchNotChunks.join(', ')}`);
    if (inChunksNotSearch.length) errors.push(`In chunks but missing in search index: ${inChunksNotSearch.join(', ')}`);
  }

  if (expectedInventory.length) {
    const missing = expectedInventory.filter(id => !searchIdSet.has(id) || !chunkIdSet.has(id));
    if (missing.length) {
      errors.push(`Public inventory missing from catalog: ${missing.join(', ')}`);
    }
  }

  // URL parity: any item present in both search index and chunks must have identical URLs
  const searchUrlMap = new Map();
  for (const item of searchIndex) {
    if (item && item.id) searchUrlMap.set(item.id, item.url);
  }
  const chunkUrlMap = new Map();
  for (const chunk of Object.values(chunks)) {
    for (const m of chunk.materials ?? []) {
      if (m && m.id && !chunkUrlMap.has(m.id)) {
        chunkUrlMap.set(m.id, m.url);
      }
    }
  }
  for (const [id, sUrl] of searchUrlMap.entries()) {
    if (chunkUrlMap.has(id)) {
      const cUrl = chunkUrlMap.get(id);
      if (sUrl !== cUrl) {
        errors.push(`URL mismatch for ${id}: search=${sUrl}, chunks=${cUrl}`);
      }
    }
  }

  return {ok: errors.length === 0, errors};
}

test('Components catalog chunks and search index expose all public components, purpose families, and layouts without duplicates or omissions, matching manifest evidence', () => {
  const searchIndex = JSON.parse(readFileSync('site/search-index.json', 'utf8'));
  const chunks = {};
  let page = 1;
  while (existsSync(`site/catalog-chunks/all-${page}.json`)) {
    chunks[`all-${page}.json`] = JSON.parse(readFileSync(`site/catalog-chunks/all-${page}.json`, 'utf8'));
    page++;
  }
  assert.equal(page - 1, 32);
  const totalChunkMaterials = Object.values(chunks).flatMap(c => c.materials ?? []);
  assert.equal(searchIndex.length, 756);
  assert.equal(totalChunkMaterials.length, 756);
  assert.equal(new Set(searchIndex.map(m => m.id)).size, 756);
  assert.equal(new Set(totalChunkMaterials.map(m => m.id)).size, 756);

  const parts = listCatalog({kind: 'components', filter: {catalogVersion: '2.6.0'}, limit: 200}).value.items
    .filter(item => item.type !== 'page').map(item => `component:${item.type}`);
  const purposes = listAllMaterials(listPlatformMaterials, 'purpose-family').map(p => p.id);
  const layouts = listAllMaterials(listPlatformMaterials, 'layout').map(l => l.id);

  assert.equal(parts.length, 64);
  assert.equal(purposes.length, 125);
  assert.equal(layouts.length, 24);

  const expectedInventory = [...parts, ...purposes, ...layouts];
  const auditResult = auditComponentCatalog({searchIndex, chunks, expectedInventory});
  assert.deepEqual(auditResult.errors, []);
  assert.equal(auditResult.ok, true);

  const manifest = JSON.parse(readFileSync('docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json', 'utf8'));
  const records = new Map(manifest.materials.map(record => [record.id, record]));
  const compProof = manifest.provenance.webSurfaces['web:/components'];
  assert.equal(compProof.proven, true);
  assert.equal(compProof.materials, 270);

  for (const id of expectedInventory) {
    const rec = records.get(id);
    assert.ok(rec, `Manifest has record for ${id}`);
    assert.ok(rec.catalogSurfaces.includes('web:/components'), `${id} catalogSurfaces contains web:/components`);
    assert.equal(rec.catalogVisible, true, `${id} catalogVisible is true`);
  }

  // Materials without /components views (e.g. design palettes) must not have web:/components
  for (const record of manifest.materials.filter(record => record.kind === 'palette' || record.kind === 'subtoken-set')) {
    assert.ok(!record.catalogSurfaces.includes('web:/components'), `${record.id} should not be in web:/components`);
  }
});

test('Components chunk and search-index audit catches omissions and duplicates in negative inputs', () => {
  const searchIndex = JSON.parse(readFileSync('site/search-index.json', 'utf8'));
  const chunks = {};
  let page = 1;
  while (existsSync(`site/catalog-chunks/all-${page}.json`)) {
    chunks[`all-${page}.json`] = JSON.parse(readFileSync(`site/catalog-chunks/all-${page}.json`, 'utf8'));
    page++;
  }
  const expectedInventory = [
    'purpose:saas-landing.hero',
    'layout:bento',
    'component:button-control',
  ];

  // 1. Negative test: omission in chunks
  const chunksWithOmission = JSON.parse(JSON.stringify(chunks));
  chunksWithOmission['all-1.json'].materials = chunksWithOmission['all-1.json'].materials.filter(m => m.id !== 'purpose:saas-landing.hero');
  const resOmissionChunks = auditComponentCatalog({searchIndex, chunks: chunksWithOmission, expectedInventory});
  assert.equal(resOmissionChunks.ok, false);
  assert.ok(resOmissionChunks.errors.some(e => e.includes('missing in chunks') || e.includes('Public inventory missing')));

  // 2. Negative test: omission in search index
  const searchWithOmission = searchIndex.filter(m => m.id !== 'layout:bento');
  const resOmissionSearch = auditComponentCatalog({searchIndex: searchWithOmission, chunks, expectedInventory});
  assert.equal(resOmissionSearch.ok, false);
  assert.ok(resOmissionSearch.errors.some(e => e.includes('missing in search index') || e.includes('Public inventory missing')));

  // 3. Negative test: duplicate in chunks
  const chunksWithDuplicate = JSON.parse(JSON.stringify(chunks));
  chunksWithDuplicate['all-1.json'].materials.push(chunksWithDuplicate['all-1.json'].materials[0]);
  const resDupChunks = auditComponentCatalog({searchIndex, chunks: chunksWithDuplicate, expectedInventory});
  assert.equal(resDupChunks.ok, false);
  assert.ok(resDupChunks.errors.some(e => e.includes('Duplicate ID in chunks')));

  // 4. Negative test: duplicate in search index
  const searchWithDuplicate = [...searchIndex, searchIndex[0]];
  const resDupSearch = auditComponentCatalog({searchIndex: searchWithDuplicate, chunks, expectedInventory});
  assert.equal(resDupSearch.ok, false);
  assert.ok(resDupSearch.errors.some(e => e.includes('Duplicate ID in search index')));

  // 5. Negative test: URL mismatch between search index and chunks (synthetic layout:bento counterexample)
  const searchWithMismatchedUrl = searchIndex.map(m =>
    m.id === 'layout:bento' ? {...m, url: '/materials/layouts/does-not-exist'} : m
  );
  const resMismatch = auditComponentCatalog({searchIndex: searchWithMismatchedUrl, chunks, expectedInventory});
  assert.equal(resMismatch.ok, false, 'Expected audit to fail when layout:bento search URL mismatches chunk URL');
  assert.ok(
    resMismatch.errors.some(
      e => e.includes('layout:bento') && e.includes('/materials/layouts/does-not-exist') && e.includes('/components/layout:bento')
    ),
    'Error message must contain ID and both URLs'
  );
});
