export const TYPE_CATALOG_PAGE_SIZE = 24;
export const TYPE_COMPARE_LIMIT = 4;

/** @param {string | null} value @param {Set<string> | null} validIds */
export function normalizeTypeSelection(value, validIds = null) {
  const seen = new Set();
  return String(value ?? '').split(',').filter(Boolean).filter(id => {
    if (!/^[a-z0-9-]+$/.test(id) || seen.has(id) || (validIds && !validIds.has(id))) return false;
    seen.add(id);
    return true;
  }).slice(0, TYPE_COMPARE_LIMIT);
}

export function toggleTypeSelection(selection, id) {
  if (selection.includes(id)) return selection.filter(item => item !== id);
  if (selection.length >= TYPE_COMPARE_LIMIT) return selection;
  return [...selection, id];
}

/** @param {URLSearchParams} params @returns {{mode: 'light' | 'dark'; explicit: boolean}} */
export function typeCatalogMode(params) {
  const mode = params.get('mode');
  return {mode: mode === 'dark' ? 'dark' : 'light', explicit: mode === 'light' || mode === 'dark'};
}

export function typeCatalogHref(current, patch = {}) {
  const params = new URLSearchParams(current);
  for (const [key, value] of Object.entries(patch)) {
    if (value === '' || value == null || (key === 'page' && Number(value) <= 1)) params.delete(key);
    else params.set(key, String(value));
  }
  const query = params.toString();
  return `/materials/typography${query ? `?${query}` : ''}`;
}

const LEGACY_PRESETS = {erp: 'tech-erp', document: 'doc-essay', marketing: 'mkt-launch', editorial: 'doc-essay'};

export function legacyTypeCatalogHref(params) {
  const preset = params.get('preset');
  if (!Object.hasOwn(LEGACY_PRESETS, preset)) return null;
  return typeCatalogHref(params, {preset: null, system: LEGACY_PRESETS[preset]});
}

export function typeCatalogPage(value, pageCount) {
  const asked = Number.parseInt(String(value ?? '1'), 10);
  return Number.isFinite(asked) ? Math.min(Math.max(asked, 1), Math.max(pageCount, 1)) : 1;
}

export function typeCatalogFamily(item) {
  return item.tags?.find(tag => ['general-product', 'enterprise', 'finance', 'developer', 'marketing', 'editorial', 'commerce', 'mobile', 'education', 'experimental'].includes(tag)) ?? 'general-product';
}

// Existing query-only links retain their combined legacy view. New links opt into
// one focused workspace; a bare entry is the lightweight catalog.
export function readTypeWorkspace(params) {
  const view = params.get('view');
  if (['catalog','specimen','compare'].includes(view)) return view;
  if (params.has('system') || params.has('with')) return 'legacy';
  return 'catalog';
}
