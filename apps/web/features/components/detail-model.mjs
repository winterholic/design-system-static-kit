import {variantKey} from '../../lib/api/variant-keys.mjs';

export const DETAIL_TABS = Object.freeze([
  {id: 'overview', label: 'Overview'},
  {id: 'variants', label: 'Variants'},
  {id: 'states', label: 'States'},
  {id: 'sizes', label: 'Sizes'},
  {id: 'playground', label: 'Playground'},
  {id: 'tokens', label: 'Tokens'},
  {id: 'code', label: 'Code'},
  {id: 'accessibility', label: 'Accessibility'},
  {id: 'composition', label: 'Composition'},
]);

const AXES = ['palette', 'subtokenSet', 'visualFamily', 'typeSystem', 'size', 'density', 'appearance', 'state', 'mode', 'exampleText', 'viewport'];
const allowedTabs = new Set(DETAIL_TABS.map(tab => tab.id));

export function playgroundAxes(view) {
  return Array.isArray(view?.playgroundAxes) ? view.playgroundAxes : AXES;
}

/** Interpret the actual document returned by the Core-backed preview request. */
export function renderDocumentVerdict(src, status, contentType, body) {
  const ok = status >= 200 && status < 300 && /^text\/html(?:\s*;|$)/i.test(contentType ?? '');
  return {src, ok, reason: ok ? null : String(body ?? '').trim() || `Core 선택 검증에 실패했습니다 (${status}).`};
}

/** A verdict for an older selection cannot authorize the current Studio link. */
export function isCurrentRenderVerdict(verdict, src) {
  return Boolean(verdict && verdict.src === src);
}

/** Component axes sent to legacy Studio include the active visual family's Core-locked values. */
export function buildStudioComponentAxes(groups, selection, familyPreset = {}) {
  return Object.fromEntries(groups.map(group => [
    group.name,
    String((selection[variantKey(group.name)] !== undefined && String(selection[variantKey(group.name)]) !== String(group.defaultValue)
      ? selection[variantKey(group.name)]
      : familyPreset[group.name] ?? selection[variantKey(group.name)] ?? group.defaultValue)),
  ]));
}

export function componentFamilyPresets(base, families) {
  if (!base) return {};
  return Object.fromEntries(families.flatMap(family => {
    const preset = family.members?.[base]?.preset;
    return preset ? [[family.id, preset]] : [];
  }));
}

export function buildTabs(view) {
  if (Array.isArray(view?.detail?.tabs)) return DETAIL_TABS.filter(tab => view.detail.tabs.includes(tab.id));
  const material = view?.material;
  const hasVariants = Boolean(view?.variants?.length || view?.variantGroups?.length);
  const hasStates = Boolean(material?.states?.values?.length);
  const hasSizes = Boolean(view?.variantGroups?.some(group => /size/i.test(group.name)) || Object.keys(material?.variants ?? {}).some(name => /size/i.test(name)));
  const hasTokens = Boolean(material?.tokens?.length);
  const hasComposition = Boolean(view?.parents?.length || view?.children?.allowed?.length || view?.related?.length || view?.pageTypes?.requiredBy?.length || view?.pageTypes?.forbiddenIn?.length);
  return DETAIL_TABS.filter(tab => tab.id === 'overview'
    || tab.id === 'variants' && hasVariants
    || tab.id === 'states' && hasStates
    || tab.id === 'sizes' && hasSizes
    || tab.id === 'playground' && Boolean(material) && playgroundAxes(view).length > 0
    || tab.id === 'tokens' && hasTokens
    || tab.id === 'code'
    || tab.id === 'accessibility'
    || tab.id === 'composition' && hasComposition);
}

export function visibleSlice(items, page = 0, pageSize = 4) {
  const size = Math.max(1, Math.floor(pageSize));
  const maxPage = Math.max(0, Math.ceil(items.length / size) - 1);
  const current = Math.min(maxPage, Math.max(0, Math.floor(page)));
  const start = current * size;
  const end = Math.min(items.length, start + size);
  return {items: items.slice(start, end), start, end, total: items.length};
}

export function readDetailUrl(params) {
  const tab = params.get('tab');
  const axes = {};
  for (const axis of AXES) {
    const value = params.get(axis);
    if (value && value.length <= 120) axes[axis] = value;
  }
  return {
    component: params.get('component') || null,
    tab: allowedTabs.has(tab) ? tab : 'overview',
    axes,
  };
}

export function writeDetailUrl(state) {
  const params = new URLSearchParams();
  if (state.component) params.set('component', state.component);
  if (state.tab && state.tab !== 'overview' && allowedTabs.has(state.tab)) params.set('tab', state.tab);
  for (const axis of AXES) {
    const value = state.axes?.[axis];
    if (typeof value === 'string' && value && value.length <= 120) params.set(axis, value);
  }
  return params.toString();
}

export function exportedSources(result) {
  return {
    html: result['index.html'] ?? result.html,
    css: result['tokens.css'] ?? result.css,
    tokens: result['tokens.json'] ?? result.tokens,
    blueprint: result['blueprint.json'] ?? result.blueprint,
  };
}

export function createCompileCache(limit, versions) {
  const capacity = Math.max(1, Math.floor(limit));
  const versionPrefix = `${versions.platform}/${versions.contract}:`;
  const entries = new Map();
  const key = request => versionPrefix + request;
  return {
    key,
    get size() { return entries.size; },
    has(request) { return entries.has(key(request)); },
    get(request) {
      const k = key(request);
      if (!entries.has(k)) return undefined;
      const value = entries.get(k);
      entries.delete(k); entries.set(k, value);
      return value;
    },
    set(request, value) {
      const k = key(request);
      entries.delete(k); entries.set(k, value);
      while (entries.size > capacity) entries.delete(entries.keys().next().value);
    },
  };
}
