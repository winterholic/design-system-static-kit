/**
 * scripts/materials/components-audit.mjs
 *
 * Component catalog chunks and search index audit validator and address judgment.
 * Shared between manifest generation (scripts/generate-material-coverage.mjs)
 * and unit test verification (tests/material-coverage.test.mjs).
 */

/**
 * Validates consistency between search index and catalog chunks.
 * Detects missing inventory items, parity mismatches, chunk bounds, duplicates,
 * and URL parity mismatches.
 *
 * @param {object} params
 * @param {Array<{id: string, url: string}>} params.searchIndex
 * @param {Record<string, {materials?: Array<{id: string, url: string}>}>} params.chunks
 * @param {string[]} [params.expectedInventory]
 * @returns {{ok: boolean, errors: string[]}}
 */
export function auditComponentCatalog({searchIndex, chunks, expectedInventory = []}) {
  const errors = [];

  const searchIds = (searchIndex ?? []).map(m => m.id);
  const searchIdSet = new Set(searchIds);
  if (searchIdSet.size !== searchIds.length) {
    const dupes = searchIds.filter((id, i) => searchIds.indexOf(id) !== i);
    errors.push(`Duplicate ID in search index: ${[...new Set(dupes)].join(', ')}`);
  }

  const chunkIds = [];
  for (const [pageName, chunk] of Object.entries(chunks ?? {})) {
    if ((chunk?.materials ?? []).length > 24) {
      errors.push(`Chunk ${pageName} exceeds 24 items (${chunk.materials.length})`);
    }
    for (const m of chunk?.materials ?? []) {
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
  for (const item of searchIndex ?? []) {
    if (item && item.id) searchUrlMap.set(item.id, item.url);
  }
  const chunkUrlMap = new Map();
  for (const chunk of Object.values(chunks ?? {})) {
    for (const m of chunk?.materials ?? []) {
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

/**
 * Resolves component catalog material IDs whose verified URL starts with /components,
 * enforcing parity and rejecting any mismatches.
 *
 * @param {Array<{id: string, url: string}>} searchIndex
 * @param {Record<string, {materials?: Array<{id: string, url: string}>}>} chunks
 * @returns {string[]}
 */
export function resolveComponentCatalogIds(searchIndex, chunks) {
  const audit = auditComponentCatalog({searchIndex, chunks});
  if (!audit.ok) {
    throw new Error(`Component catalog audit failed in manifest generation:\n${audit.errors.join('\n')}`);
  }
  return (searchIndex ?? [])
    .filter(m => m.url && m.url.startsWith('/components'))
    .map(m => m.id);
}
