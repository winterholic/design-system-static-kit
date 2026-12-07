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

export function renderDocumentVerdict(src, status, contentType, body) {
  const validStatus = status === 200;
  const validMime = /^text\/html(?:\s*;|$)/i.test(contentType ?? '');
  const compiled = isCompiledRenderDocument(body);
  const ok = validStatus && validMime && compiled;
  const reason = ok ? null : String(body ?? '').trim() || (!validStatus ? `Core 선택 검증에 실패했습니다 (${status}).` : !validMime ? 'Core 응답이 HTML 문서가 아닙니다.' : '현재 선택의 컴파일 HTML 문서가 아닙니다.');
  return {src, ok, reason};
}

export function isCurrentRenderVerdict(verdict, src) {
  return Boolean(verdict && verdict.src === src);
}

/** A normalized identity for the exact component render path and query selection. */
export function renderRequestIdentity(value, base = 'http://static-kit.local') {
  const url = new URL(value, base);
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const query = [...url.searchParams.entries()]
    .sort(([ak, av], [bk, bv]) => compare(ak, bk) || compare(av, bv))
    .map(([key, item]) => `${encodeURIComponent(key)}=${encodeURIComponent(item)}`)
    .join('&');
  return `${url.pathname}${query ? `?${query}` : ''}`;
}

// Coalesce text-only edits without delaying the initial render or a material change.
// Exact render identity is still checked against the final request.
export function previewRequestDelay(previous, next) {
  if (!previous || !next || previous === next) return 0;
  try {
    const before = new URL(previous, 'http://static-kit.local');
    const after = new URL(next, 'http://static-kit.local');
    if (before.searchParams.get('exampleText') === after.searchParams.get('exampleText')) return 0;
    before.searchParams.delete('exampleText');
    after.searchParams.delete('exampleText');
    return before.origin === after.origin && renderRequestIdentity(before.href) === renderRequestIdentity(after.href) ? 250 : 0;
  } catch {
    return 0;
  }
}

export function isSameRenderRequest(requestUrl, responseUrl, base) {
  try {
    const request = new URL(requestUrl, base);
    const response = new URL(responseUrl, base);
    return request.origin === response.origin && renderRequestIdentity(request.href) === renderRequestIdentity(response.href);
  } catch {
    return false;
  }
}

export function isCompiledRenderDocument(body) {
  return /^\s*<!doctype\s+html\b/i.test(body ?? '')
    && /<html\b[\s\S]*?<head\b/i.test(body)
    && /<meta\s+name=["']generator["']\s+content=["']Static Kit platform [^"']+["']/i.test(body)
    && /<body\b[\s\S]*<\/body\s*>/i.test(body);
}

export function renderResponseVerdict({requestUrl, responseUrl, status, contentType, body, identity, base}) {
  const response = renderDocumentVerdict(requestUrl, status, contentType, body);
  const sameRequest = isSameRenderRequest(requestUrl, responseUrl, base);
  const sameIdentity = identity === renderRequestIdentity(requestUrl, base);
  const ok = response.ok && sameRequest && sameIdentity;
  let reason = response.reason;
  if (!sameRequest) reason = 'Core 응답 URL이 현재 선택 요청과 다릅니다.';
  else if (status !== 200 || !/^text\/html(?:\s*;|$)/i.test(contentType ?? '')) reason = response.reason;
  else if (!isCompiledRenderDocument(body)) reason = '현재 선택의 컴파일 HTML 문서가 아닙니다.';
  else if (!sameIdentity) reason = 'Core 응답 identity가 현재 선택 요청과 다릅니다.';
  return {src: requestUrl, ok, reason: ok ? null : reason};
}

export function buildTabs(view) {
  if (Array.isArray(view?.detail?.tabs)) return DETAIL_TABS.filter(tab => view.detail.tabs.includes(tab.id));
  const material = view?.material;
  const hasVariants = Boolean(view?.variants?.length || view?.variantGroups?.length);
  const hasStates = Boolean(material?.states?.values?.length);
  const hasSizes = Boolean(view?.variantGroups?.some(group => /size|density/i.test(group.name)) || Object.keys(material?.variants ?? {}).some(name => /size|density/i.test(name)));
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
