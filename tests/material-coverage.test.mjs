import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {catalogRegistry, CATEGORIES} from '../src/materials/index.mjs';
import {listPlatformMaterials, listCatalog} from '../src/service/index.mjs';
import {auditComponentCatalog, resolveComponentCatalogIds} from '../scripts/materials/components-audit.mjs';

export {auditComponentCatalog, resolveComponentCatalogIds};

const run = () => execFileSync(process.execPath, ['scripts/materials/coverage.mjs'], {encoding: 'utf8'});

function collectAllPages(listPage, query) {
  const items = [];
  const seenCursors = new Set();
  let cursor;
  for (let page = 0; page < 10_000; page++) {
    const result = listPage({...query, ...(cursor ? {cursor} : {})});
    assert.equal(result?.ok, true, `${query.kind}: page ${page} reply is ok`);
    assert.ok(Array.isArray(result.value?.items), `${query.kind}: page ${page} has an items array`);
    items.push(...result.value.items);
    const nextCursor = result.value.nextCursor;
    assert.ok(nextCursor === null || (typeof nextCursor === 'string' && nextCursor.length > 0), `${query.kind}: page ${page} nextCursor is null or a non-empty string`);
    if (nextCursor === null) return items;
    assert.ok(!seenCursors.has(nextCursor), `${query.kind}: repeated cursor ${nextCursor}`);
    seenCursors.add(nextCursor);
    cursor = nextCursor;
  }
  assert.fail(`${query.kind}: pagination exceeded 10,000 pages without ending`);
}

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
  const palettes = collectAllPages(listPlatformMaterials, {kind: 'palette', limit: 200});
  const sets = collectAllPages(listPlatformMaterials, {kind: 'subtoken-set', limit: 200});
  assert.ok(palettes.length > 0, 'registered palette inventory is not empty');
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

test('Components catalog chunks and search index expose all public components, purpose families, and layouts without duplicates or omissions, matching manifest evidence', () => {
  assert.throws(
    () => collectAllPages(() => ({ok: true, value: {items: [], nextCursor: 'o200'}}), {kind: 'cursor-fixture'}),
    /repeated cursor o200/,
    'repeated page cursors fail instead of looping',
  );
  assert.throws(
    () => collectAllPages(() => ({ok: true, value: {items: null, nextCursor: null}}), {kind: 'malformed-fixture'}),
    /items array/,
    'malformed page replies fail instead of appearing empty',
  );
  const searchIndex = JSON.parse(readFileSync('site/search-index.json', 'utf8'));
  const chunks = {};
  let page = 1;
  while (existsSync(`site/catalog-chunks/all-${page}.json`)) {
    chunks[`all-${page}.json`] = JSON.parse(readFileSync(`site/catalog-chunks/all-${page}.json`, 'utf8'));
    page++;
  }
  const totalChunkMaterials = Object.values(chunks).flatMap(c => c.materials ?? []);
  const chunkCount = page - 1;
  assert.equal(chunkCount, Math.ceil(totalChunkMaterials.length / 24), 'chunk count matches material count divided by 24');
  assert.ok(chunkCount > 0, 'chunk inventory is not empty');
  for (const [chunkName, chunk] of Object.entries(chunks)) {
    assert.ok((chunk.materials ?? []).length <= 24, `${chunkName} materials count (${chunk.materials?.length}) must not exceed 24`);
  }

  // Parity between search index and chunk materials
  assert.equal(searchIndex.length, totalChunkMaterials.length, 'search index and chunk items count parity');
  assert.equal(new Set(searchIndex.map(m => m.id)).size, searchIndex.length, 'no duplicate IDs in search index');
  assert.equal(new Set(totalChunkMaterials.map(m => m.id)).size, totalChunkMaterials.length, 'no duplicate IDs in chunks');
  assert.ok(searchIndex.length > 0, 'search index is not empty');

  // Destination parity and coverage between search index and chunks
  const searchUrls = new Set(searchIndex.map(m => m.url).filter(Boolean));
  const chunkUrls = new Set(totalChunkMaterials.map(m => m.url).filter(Boolean));
  assert.deepEqual([...searchUrls].sort(), [...chunkUrls].sort(), 'search index and chunk destinations must form identical URL sets');
  assert.ok(searchUrls.size > 0, 'catalog destinations are not empty');

  const parts = collectAllPages(listCatalog, {kind: 'components', filter: {catalogVersion: '2.6.0'}, limit: 200})
    .filter(item => item.type !== 'page').map(item => `component:${item.type}`);
  const purposes = collectAllPages(listPlatformMaterials, {kind: 'purpose-family', limit: 200}).map(item => item.id);
  const layouts = collectAllPages(listPlatformMaterials, {kind: 'layout', limit: 200}).map(item => item.id);

  assert.ok(parts.length > 0, 'public component inventory is not empty');
  assert.ok(purposes.length > 0, 'public purpose-family inventory is not empty');
  assert.ok(layouts.length > 0, 'public layout inventory is not empty');

  const expectedInventory = [...parts, ...purposes, ...layouts];
  const auditResult = auditComponentCatalog({searchIndex, chunks, expectedInventory});
  assert.deepEqual(auditResult.errors, []);
  assert.equal(auditResult.ok, true);

  const manifestPath = existsSync('docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json')
    ? 'docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json'
    : fileURLToPath(new URL('../docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json', import.meta.url));
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const records = new Map(manifest.materials.map(record => [record.id, record]));
  const compProof = manifest.provenance.webSurfaces['web:/components'];
  assert.equal(compProof.proven, true);

  const compIdsInSearch = searchIndex.filter(m => m.url && m.url.startsWith('/components')).map(m => m.id);
  assert.equal(compProof.materials, compIdsInSearch.length, 'manifest web:/components count must match search index /components items');
  assert.ok(compProof.materials > 0, 'manifest web:/components inventory is not empty');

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
    'purpose:button.close',
    'layout:bento',
    'component:button-control',
  ];

  // 1. Negative test: omission in chunks (dynamically find chunk containing target item, no hardcoded file index)
  const targetId = 'purpose:button.close';
  const chunkKeyForTarget = Object.keys(chunks).find(k => (chunks[k].materials ?? []).some(m => m.id === targetId));
  assert.ok(chunkKeyForTarget, `Found chunk containing ${targetId}`);
  const chunksWithOmission = JSON.parse(JSON.stringify(chunks));
  chunksWithOmission[chunkKeyForTarget].materials = chunksWithOmission[chunkKeyForTarget].materials.filter(m => m.id !== targetId);
  const resOmissionChunks = auditComponentCatalog({searchIndex, chunks: chunksWithOmission, expectedInventory});
  assert.equal(resOmissionChunks.ok, false);
  assert.ok(resOmissionChunks.errors.some(e => e.includes('missing in chunks') || e.includes('Public inventory missing')));

  // 2. Negative test: omission in search index
  const searchWithOmission = searchIndex.filter(m => m.id !== 'layout:bento');
  const resOmissionSearch = auditComponentCatalog({searchIndex: searchWithOmission, chunks, expectedInventory});
  assert.equal(resOmissionSearch.ok, false);
  assert.ok(resOmissionSearch.errors.some(e => e.includes('missing in search index') || e.includes('Public inventory missing')));

  // 3. Negative test: duplicate in chunks
  const firstChunkKey = Object.keys(chunks)[0];
  const chunksWithDuplicate = JSON.parse(JSON.stringify(chunks));
  chunksWithDuplicate[firstChunkKey].materials.push(chunksWithDuplicate[firstChunkKey].materials[0]);
  const resDupChunks = auditComponentCatalog({searchIndex, chunks: chunksWithDuplicate, expectedInventory});
  assert.equal(resDupChunks.ok, false);
  assert.ok(resDupChunks.errors.some(e => e.includes('Duplicate ID in chunks')));

  // 4. Negative test: duplicate in search index
  const searchWithDuplicate = [...searchIndex, searchIndex[0]];
  const resDupSearch = auditComponentCatalog({searchIndex: searchWithDuplicate, chunks, expectedInventory});
  assert.equal(resDupSearch.ok, false);
  assert.ok(resDupSearch.errors.some(e => e.includes('Duplicate ID in search index')));

  // 5. Negative test: URL mismatch between search index and chunks with different /components URLs (synthetic layout:bento counterexample)
  const searchWithMismatchedUrl = searchIndex.map(m =>
    m.id === 'layout:bento' ? {...m, url: '/components/layout:bento-mismatched'} : m
  );
  const resMismatch = auditComponentCatalog({searchIndex: searchWithMismatchedUrl, chunks, expectedInventory});
  assert.equal(resMismatch.ok, false, 'Expected audit to fail when layout:bento search URL mismatches chunk URL');
  assert.ok(
    resMismatch.errors.some(
      e => e.includes('layout:bento') && e.includes('/components/layout:bento-mismatched') && e.includes('/components/layout:bento')
    ),
    'Error message must contain ID and both URLs'
  );

  // 6. Negative test: Generator path rejection on layout:bento counterexample with ID and both URLs revealed
  assert.throws(
    () => resolveComponentCatalogIds(searchWithMismatchedUrl, chunks),
    (err) => {
      assert.ok(err instanceof Error);
      assert.ok(err.message.includes('layout:bento'));
      assert.ok(err.message.includes('/components/layout:bento-mismatched'));
      assert.ok(err.message.includes('/components/layout:bento'));
      return true;
    },
    'Generator resolution must reject layout:bento with diagnostic containing ID and both URLs'
  );

  // 7. Positive test: Legitimate additions across chunk boundaries computed dynamically
  const initialChunkCount = Object.keys(chunks).length;
  const lastChunkKey = `all-${initialChunkCount}.json`;
  const expandedChunks = JSON.parse(JSON.stringify(chunks));
  const lastChunk = expandedChunks[lastChunkKey];
  const currentLastItems = lastChunk.materials ?? [];
  const roomInLastChunk = 24 - currentLastItems.length;
  const neededToFill = roomInLastChunk > 0 ? roomInLastChunk : 0;
  const spillCount = 1;
  const addedCount = neededToFill + spillCount;

  const syntheticItems = Array.from({length: addedCount}, (_, i) => ({
    id: `component:synthetic-control-${i + 1}`,
    url: `/components/synthetic-control-${i + 1}`,
  }));

  if (neededToFill > 0) {
    lastChunk.materials.push(...syntheticItems.slice(0, neededToFill));
  }
  assert.equal(lastChunk.materials.length, 24, `${lastChunkKey} filled to 24-item limit`);

  const newChunkIndex = initialChunkCount + 1;
  const newChunkKey = `all-${newChunkIndex}.json`;
  const spillItems = syntheticItems.slice(neededToFill);
  expandedChunks[newChunkKey] = {
    page: newChunkIndex,
    materials: spillItems,
  };

  const expandedSearch = [...searchIndex, ...syntheticItems];
  assert.equal(expandedSearch.length, searchIndex.length + addedCount, 'search index expanded dynamically');
  assert.equal(Object.keys(expandedChunks).length, initialChunkCount + 1, 'chunks expanded to new chunk');

  const initialDestinations = new Set([
    ...searchIndex.map(m => m.url),
    ...Object.values(chunks).flatMap(c => c.materials ?? []).map(m => m.url),
  ].filter(Boolean));
  const expandedDestinations = new Set([
    ...expandedSearch.map(m => m.url),
    ...Object.values(expandedChunks).flatMap(c => c.materials ?? []).map(m => m.url),
  ].filter(Boolean));
  assert.equal(expandedDestinations.size, initialDestinations.size + addedCount, 'new unique destinations permitted');

  const resLegit = auditComponentCatalog({
    searchIndex: expandedSearch,
    chunks: expandedChunks,
    expectedInventory: [...expectedInventory, ...syntheticItems.map(m => m.id)],
  });
  assert.equal(resLegit.ok, true, 'Legitimate additions across chunk boundaries pass audit');
  assert.deepEqual(resLegit.errors, []);
  const resolvedLegitIds = resolveComponentCatalogIds(expandedSearch, expandedChunks);
  assert.ok(syntheticItems.every(item => resolvedLegitIds.includes(item.id)), 'Generator resolves all newly added component IDs across chunk boundary');

  // 8. Negative test: omission in the new chunk detected
  const chunksWithNewOmission = JSON.parse(JSON.stringify(expandedChunks));
  chunksWithNewOmission[newChunkKey].materials = [];
  const resOmitNew = auditComponentCatalog({
    searchIndex: expandedSearch,
    chunks: chunksWithNewOmission,
    expectedInventory: [...expectedInventory, spillItems[0].id],
  });
  assert.equal(resOmitNew.ok, false);
  assert.ok(resOmitNew.errors.some(e => e.includes(spillItems[0].id) && (e.includes('missing in chunks') || e.includes('Public inventory missing'))));

  // 9. Negative test: duplicate in new chunk and search index detected
  const chunksWithNewDupe = JSON.parse(JSON.stringify(expandedChunks));
  chunksWithNewDupe[newChunkKey].materials.push(spillItems[0]);
  const resDupeNew = auditComponentCatalog({searchIndex: expandedSearch, chunks: chunksWithNewDupe, expectedInventory});
  assert.equal(resDupeNew.ok, false);
  assert.ok(resDupeNew.errors.some(e => e.includes('Duplicate ID in chunks')));

  const searchWithDupeNew = [...expandedSearch, spillItems[0]];
  const resDupeSearchNew = auditComponentCatalog({searchIndex: searchWithDupeNew, chunks: expandedChunks, expectedInventory});
  assert.equal(resDupeSearchNew.ok, false);
  assert.ok(resDupeSearchNew.errors.some(e => e.includes('Duplicate ID in search index')));

  // 10. Negative test: URL mismatch on new chunk item detected by audit and generator rejection
  const searchWithNewMismatch = expandedSearch.map(m =>
    m.id === spillItems[0].id ? {...m, url: '/components/synthetic-mismatch-url'} : m
  );
  const resMismatchNew = auditComponentCatalog({searchIndex: searchWithNewMismatch, chunks: expandedChunks, expectedInventory});
  assert.equal(resMismatchNew.ok, false);
  assert.ok(
    resMismatchNew.errors.some(
      e => e.includes(spillItems[0].id) && e.includes('/components/synthetic-mismatch-url') && e.includes(spillItems[0].url)
    ),
    'Error message must contain new chunk item ID and both URLs'
  );
  assert.throws(
    () => resolveComponentCatalogIds(searchWithNewMismatch, expandedChunks),
    (err) => {
      assert.ok(err instanceof Error);
      assert.ok(err.message.includes(spillItems[0].id));
      assert.ok(err.message.includes('/components/synthetic-mismatch-url'));
      return true;
    },
    'Generator resolution must reject new chunk URL mismatch'
  );

  // 11. Negative test: 24 item upper bound violation in chunk detected
  const chunksExceedingCap = JSON.parse(JSON.stringify(expandedChunks));
  chunksExceedingCap[lastChunkKey].materials.push({id: 'component:cap-exceeder', url: '/components/cap-exceeder'});
  const searchExceedingCap = [...expandedSearch, {id: 'component:cap-exceeder', url: '/components/cap-exceeder'}];
  const resCap = auditComponentCatalog({searchIndex: searchExceedingCap, chunks: chunksExceedingCap, expectedInventory});
  assert.equal(resCap.ok, false);
  assert.ok(resCap.errors.some(e => e.includes(`Chunk ${lastChunkKey} exceeds 24 items (25)`)));
});
