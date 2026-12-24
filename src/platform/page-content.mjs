/**
 * 페이지 계획(ADR 0012 §6 확장, 계약 0.2.0): 목적과 콘텐츠 구조를 받아 레이아웃 패턴·슬롯을 고르고, 콘텐츠를 슬롯에 놓는다.
 *
 * - 뼈대는 구형 템플릿이다. 패턴(src/profiles/data.mjs PATTERNS)이 템플릿 하나와 슬롯을 정하고, 콘텐츠가 없는 필수 슬롯은 템플릿의 내용이 들어간다.
 * - 데이터 양이 배치를 바꾼다: KPI 개수 → 격자 열 수와 밀도, 표 행 수 → 표 종류·변형·툴바, 차트 개수 → 슬롯 구성, 카드 개수 → 열 수.
 * - 요청한 것을 넣지 못하면 다른 것으로 바꾸지 않고 이유(P_PAGE_*)와 대안을 낸다.
 * - AI가 HTML·CSS를 만들지 않는다. 노드는 등록된 노드 문법의 필드만 채우고, 렌더는 기존 렌더러가 한다(page.mjs).
 *
 * 이 파일은 계산만 한다(시간·난수·전역 상태 없음). 같은 입력은 같은 계획을 낸다.
 */
import {createBlueprint, templates, pageTypes, themes, navLimits, axes} from '../catalog/index.mjs';
import {RENDER_REVISIONS} from '../catalog/materials-field.mjs';
import {nodeSpecAt} from '../catalog/node-extensions.mjs';
import {resolveChartPreset} from '../render/chart-presets.mjs';
import {PATTERNS} from '../profiles/data.mjs';
import {axisIds} from './axes.mjs';
import {axisBans} from '../catalog/axes.mjs';
import {STATE_KINDS} from './data/states.mjs';
import {getPurposeFamily, PURPOSE_FAMILY_IDS} from './families/index.mjs';
import {DOMAIN_CONTEXTS, DOMAIN_CONTEXT_IDS, getDomainContext, isValidDomainContext, domainContextsForPurpose, normalizeDomainContext} from './domain-context.mjs';
import {pageTypeIds} from '../catalog/pagetypes.mjs';

export const PAGE_REQUEST_KEYS = Object.freeze(['purpose', 'context', 'domainContext', 'pattern', 'shell', 'width', 'density', 'mode', 'styleContext', 'palette', 'subtokenSet', 'typeSystem', 'families', 'components', 'content', 'candidates', 'surface', 'motion', 'background', 'media', 'states', 'renderRevision']);
/** 컴포넌트는 기반 컴포넌트(base) 또는 목적 패밀리(purpose, 예 purpose:card.kpi) 중 하나다. 목적 패밀리는 variant·id도 받는다. */
export const PAGE_COMPONENT_KEYS = Object.freeze(['base', 'purpose', 'family', 'props', 'variant', 'content', 'slot', 'id']);
export const PAGE_CONTENT_KEYS = Object.freeze(['name', 'nav', 'title', 'description', 'actions', 'kpis', 'charts', 'table', 'list', 'hero', 'features', 'featuresTitle', 'quotes', 'faq', 'cta', 'lead', 'sections', 'articles', 'pricing', 'pricingTitle', 'notice', 'products', 'productsTitle', 'status']);
export const MAX_CANDIDATES = 8;
/** 표가 이 행 수를 넘으면 쪽 단위로 나눠 첫 쪽만 놓고 페이지네이션을 둔다(구형 table·data-table 노드는 최대 40행). */
export const TABLE_PAGE_ROWS = 20;
/** 표가 이 행 수를 넘으면 검색·필터 줄을 둔다. */
export const TABLE_TOOLBAR_ROWS = 10;
export const PAGE_CATALOG_VERSION = '2.6.0';
const GRID_MAX = 12, PRODUCTS_PER_PAGE = 12;

/** 페이지 목적. patterns는 선호 순서가 아니라 후보 목록이다(데이터 양과 요청이 순서를 정한다). */
export const PURPOSES = Object.freeze({
  'saas-landing': {label: 'SaaS 랜딩', patterns: ['marketing-landing'], density: 'comfortable'},
  'work-dashboard': {label: '업무 대시보드', patterns: ['dashboard-grid', 'erp-workspace', 'admin-settings'], density: 'comfortable'},
  'editorial-docs': {label: '에디토리얼·문서', patterns: ['editorial-article', 'docs-reference'], density: 'comfortable'},
  commerce: {label: '커머스', patterns: ['commerce-listing', 'commerce-detail', 'commerce-checkout'], density: 'comfortable'},
});
export const PURPOSE_IDS = Object.freeze(Object.keys(PURPOSES));
const MOBILE_PATTERNS = ['mobile-navigation', 'mobile-form'];
const COMMON_PAGE_CONTENT = ['name', 'nav', 'title', 'description', 'actions', 'status'];

export function pagePatternsFor(purpose, domainContext) {
  const patterns = PURPOSES[purpose].patterns;
  return purpose === 'work-dashboard' && domainContext === 'mobile-app' ? [...patterns, ...MOBILE_PATTERNS] : patterns;
}

const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const diag = (code, path, message, extra = {}) => ({code, path, severity: 'error', message, ...extra});
const clone = x => structuredClone(x);
const strip = (prefix, id) => (typeof id === 'string' && id.startsWith(prefix) ? id.slice(prefix.length) : id);
const canHold = (parent, child) => Boolean(nodeSpecAt(parent, PAGE_CATALOG_VERSION)?.children?.includes(child));
const placeLikeOf = type => nodeSpecAt(type, PAGE_CATALOG_VERSION)?.placeLike ?? type;

/** 격자 열 수. 마지막 줄에 한 칸만 남지 않게 하고, 빈 칸이 가장 적은 열 수를 고른다(같으면 넓은 열). 2개 이하는 2열. */
export function columnsFor(n) {
  if (n <= 2) return 'two';
  if (n === 3) return 'three';
  const fits = [4, 3].filter(c => n % c !== 1).map(c => ({c, gap: (c - (n % c)) % c}));
  const best = fits.sort((a, b) => a.gap - b.gap || b.c - a.c)[0] ?? {c: 3};
  return {3: 'three', 4: 'four'}[best.c];
}
const COLUMN_COUNT = {two: 2, three: 3, four: 4};
const chartColumnsFor = n => (n === 2 || n === 4 ? 'two' : 'three');
const pick = (obj, keys) => Object.fromEntries(keys.filter(k => obj?.[k] !== undefined).map(k => [k, obj[k]]));

// Validate collection shapes before planning or slicing the first page. This
// prevents malformed JSON from throwing and catches invalid off-page entries.
function contentShapeDiagnostics(content) {
  const errors = [];
  const fail = (path, message) => errors.push(diag('P_PAGE_CONTENT', path, message));
  for (const key of ['actions', 'features', 'products', 'kpis', 'quotes', 'pricing', 'faq', 'articles']) {
    const value = content[key];
    if (value === undefined) continue;
    if (!Array.isArray(value)) {
      fail('$.content.' + key, key + '는 객체 배열입니다');
      continue;
    }
    value.forEach((item, i) => {
      if (!plain(item)) fail('$.content.' + key + '[' + i + ']', key + '의 각 항목은 객체입니다');
    });
  }
  const list = content.list;
  if (list !== undefined) {
    if (!plain(list)) fail('$.content.list', 'list는 객체입니다');
    else if (list.items !== undefined && !Array.isArray(list.items)) fail('$.content.list.items', 'items는 배열입니다');
  }
  const table = content.table;
  if (plain(table)) {
    if (table.showTitle !== undefined && typeof table.showTitle !== 'boolean') fail('$.content.table.showTitle', 'showTitle은 불리언입니다');
    if (Array.isArray(table.columns)) table.columns.forEach((column, i) => {
      if (typeof column !== 'string' && !plain(column)) fail('$.content.table.columns[' + i + ']', '열은 문자열 또는 객체입니다');
    });
    if (Array.isArray(table.rows)) table.rows.forEach((row, i) => {
      if (!Array.isArray(row) && !plain(row)) fail('$.content.table.rows[' + i + ']', '행은 배열 또는 객체입니다');
    });
  }
  return errors;
}

/** 1단계 보조: 요청 모양 검사(닫힌 키). 개별 값의 의미(id가 등록됐는가 등)는 계획·선택 단계가 본다. */
export function normalizePageRequest(request) {
  const diagnostics = [];
  if (!plain(request)) return {intent: null, diagnostics: [diag('P_REQUEST', '$', '요청은 객체여야 합니다')]};
  for (const k of Object.keys(request)) if (!PAGE_REQUEST_KEYS.includes(k)) diagnostics.push(diag('P_REQUEST_KEY', `$.${k}`, `지원하지 않는 키: ${k}. 임의 CSS·HTML 경로는 없습니다`, {alternatives: PAGE_REQUEST_KEYS}));
  if (typeof request.purpose !== 'string' || !PURPOSE_IDS.includes(request.purpose)) diagnostics.push(diag('P_PAGE_PURPOSE', '$.purpose', `목적은 ${PURPOSE_IDS.join('·')} 중 하나입니다(받은 값: ${JSON.stringify(request.purpose) ?? 'undefined'})`, {alternatives: PURPOSE_IDS}));
  let domainCtx = null;
  let explicitPageType = null;
  const rawContext = request.domainContext !== undefined ? request.domainContext : request.context;
  const contextKey = request.domainContext !== undefined ? '$.domainContext' : '$.context';
  if (rawContext !== undefined) {
    if (typeof rawContext !== 'string' || !isValidDomainContext(rawContext)) {
      diagnostics.push(diag('P_REQUEST_CONTEXT', contextKey, `알 수 없는 도메인 맥락: ${JSON.stringify(rawContext)}. 지원 맥락: ${DOMAIN_CONTEXT_IDS.join('·')}`, {alternatives: DOMAIN_CONTEXT_IDS}));
    } else {
      domainCtx = getDomainContext(rawContext);
      if (typeof request.purpose === 'string' && PURPOSE_IDS.includes(request.purpose) && domainCtx.purpose !== request.purpose) {
        diagnostics.push(diag('P_CONTEXT_PURPOSE_MISMATCH', contextKey, `'${domainCtx.id}' 도메인 맥락은 '${domainCtx.purpose}' 목적에서 사용합니다(현재 목적: '${request.purpose}')`, {alternatives: domainContextsForPurpose(request.purpose)}));
      }
    }
  }
  if (request.domainContext !== undefined && request.context !== undefined) {
    if (typeof request.context !== 'string') {
      diagnostics.push(diag('P_REQUEST_CONTEXT', '$.context', 'context는 문자열이어야 합니다'));
    } else if (domainCtx) {
      if (request.context.startsWith('domain:')) {
        if (isValidDomainContext(request.context)) {
          const norm = normalizeDomainContext(request.context);
          if (norm && norm !== domainCtx.id) {
            diagnostics.push(diag('P_REQUEST_CONTEXT', '$.context', `context '${request.context}'와 domainContext '${request.domainContext}'가 서로 다른 도메인 맥락입니다`, {alternatives: [domainCtx.id]}));
          }
        } else {
          diagnostics.push(diag('P_REQUEST_CONTEXT', '$.context', `알 수 없는 도메인 맥락 또는 페이지 유형: ${JSON.stringify(request.context)}. 지원 맥락: ${DOMAIN_CONTEXT_IDS.join('·')}`, {alternatives: DOMAIN_CONTEXT_IDS}));
        }
      } else if (pageTypeIds.includes(request.context)) {
        explicitPageType = request.context;
        if (!domainCtx.pageTypes.includes(request.context)) {
          diagnostics.push(diag('P_REQUEST_CONTEXT', '$.context', `'${request.context}' 페이지 유형은 '${domainCtx.label}'(${domainCtx.id}) 도메인 맥락에 속하지 않습니다`, {alternatives: domainCtx.pageTypes}));
        }
      } else if (isValidDomainContext(request.context)) {
        const norm = normalizeDomainContext(request.context);
        if (norm && norm !== domainCtx.id) {
          diagnostics.push(diag('P_REQUEST_CONTEXT', '$.context', `context '${request.context}'와 domainContext '${request.domainContext}'가 서로 다른 도메인 맥락입니다`, {alternatives: [domainCtx.id]}));
        }
      } else {
        diagnostics.push(diag('P_REQUEST_CONTEXT', '$.context', `알 수 없는 도메인 맥락 또는 페이지 유형: ${JSON.stringify(request.context)}. 지원 맥락: ${DOMAIN_CONTEXT_IDS.join('·')}`, {alternatives: DOMAIN_CONTEXT_IDS}));
      }
    }
  }
  const content = request.content ?? {};
  const contentKeys = domainCtx?.id === 'mobile-app' ? [...PAGE_CONTENT_KEYS, 'form'] : PAGE_CONTENT_KEYS;
  if (!plain(content)) diagnostics.push(diag('P_REQUEST_CONTENT', '$.content', 'content는 객체여야 합니다', {alternatives: contentKeys}));
  else {
    for (const k of Object.keys(content)) if (!contentKeys.includes(k)) diagnostics.push(diag('P_REQUEST_KEY', `$.content.${k}`, `지원하지 않는 콘텐츠 키: ${k}`, {alternatives: contentKeys}));
    diagnostics.push(...contentShapeDiagnostics(content));
  }
  const components = request.components ?? [];
  if (!Array.isArray(components)) diagnostics.push(diag('P_REQUEST_COMPONENTS', '$.components', 'components는 배열입니다'));
  else components.forEach((c, i) => {
    if (!plain(c) || (typeof c.base !== 'string') === (typeof c.purpose !== 'string')) { diagnostics.push(diag('P_REQUEST_COMPONENTS', `$.components[${i}]`, '{base 또는 purpose 중 하나, family?, props?, variant?, content, slot?} 객체여야 합니다')); return; }
    if (typeof c.purpose === 'string' && !getPurposeFamily(c.purpose)) diagnostics.push(diag('P_PAGE_COMPONENT', `$.components[${i}].purpose`, `등록되지 않은 목적 패밀리: ${c.purpose}`, {alternatives: PURPOSE_FAMILY_IDS}));
    for (const k of Object.keys(c)) if (!PAGE_COMPONENT_KEYS.includes(k)) diagnostics.push(diag('P_REQUEST_KEY', `$.components[${i}].${k}`, `지원하지 않는 키: ${k}`, {alternatives: PAGE_COMPONENT_KEYS}));
  });
  const families = request.families ?? [];
  if (!Array.isArray(families)) diagnostics.push(diag('P_REQUEST_FAMILIES', '$.families', 'families는 패밀리 id 배열입니다'));
  const reqStates = request.states ?? {};
  if (!plain(reqStates)) diagnostics.push(diag('P_REQUEST_STATES', '$.states', 'states는 {empty?, loading?, error?, success?: 상태 패턴 id} 객체입니다'));
  else for (const [k, v] of Object.entries(reqStates)) {
    if (!STATE_KINDS.includes(k)) diagnostics.push(diag('P_REQUEST_KEY', `$.states.${k}`, `상태는 ${STATE_KINDS.join('·')}입니다`, {alternatives: STATE_KINDS}));
    else if (typeof v !== 'string') diagnostics.push(diag('P_REQUEST_STATES', `$.states.${k}`, '상태 패턴 id 문자열입니다'));
  }
  const limit = request.candidates ?? 3;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_CANDIDATES) diagnostics.push(diag('P_REQUEST_CANDIDATES', '$.candidates', `candidates는 1~${MAX_CANDIDATES} 정수입니다`));
  const mode = request.mode ?? 'light';
  if (!['light', 'dark'].includes(mode)) diagnostics.push(diag('P_ATTR_MODE', '$.mode', 'mode는 light·dark입니다'));
  for (const [key, list] of [['shell', axes.shell], ['width', axes.width], ['density', axes.density]]) {
    if (request[key] !== undefined && !list.includes(request[key])) diagnostics.push(diag('P_ATTR_AXIS', `$.${key}`, `${key}는 ${list.join('·')} 중 하나입니다(받은 값: ${JSON.stringify(request[key])})`, {alternatives: list}));
  }
  for (const key of ['pattern', 'styleContext', 'palette', 'subtokenSet', 'typeSystem', 'surface', 'motion', 'background', 'media']) if (request[key] !== undefined && typeof request[key] !== 'string') diagnostics.push(diag('P_REQUEST', `$.${key}`, `${key}는 문자열입니다`));
  if (request.renderRevision !== undefined && !RENDER_REVISIONS.includes(request.renderRevision)) diagnostics.push(diag('P_REQUEST', '$.renderRevision', 'renderRevision은 '+RENDER_REVISIONS.join('·')+'만 지원합니다'));
  const intent = {
    ...(RENDER_REVISIONS.includes(request.renderRevision) ? {renderRevision: request.renderRevision} : {}),
    purpose: request.purpose, context: domainCtx ? domainCtx.id : null, pageType: explicitPageType, pattern: request.pattern ?? null, shell: request.shell ?? null, width: request.width ?? null, density: request.density ?? null, mode,
    styleContext: request.styleContext ?? null, palette: request.palette ?? null, subtokenSet: request.subtokenSet ?? null, typeSystem: request.typeSystem ?? null,
    families: Array.isArray(families) ? [...families] : [], components: Array.isArray(components) ? clone(components).map(c => (plain(c) && c.purpose && getPurposeFamily(c.purpose) ? {...c, base: getPurposeFamily(c.purpose).bases[0]} : c)) : [], surface: request.surface ?? null, motion: request.motion ?? null, background: request.background ?? null, media: request.media ?? null, states: plain(reqStates) ? {...reqStates} : {}, content: plain(content) ? clone(content) : {}, candidates: Number.isInteger(limit) ? limit : 3,
  };
  return {intent, diagnostics};
}

// ---------------------------------------------------------------------------------------------------------------------
// 슬롯에 놓는 콘텐츠 → 노드

const ACTION_KEYS = ['label', 'href', 'variant'];
const action = a => ({href: '#main', variant: 'primary', ...pick(a, ACTION_KEYS)});

/** 계획 작성 중 쓰는 도구. fail은 진단을 모으고, note는 레이아웃 결정(왜 이 배치인가)을 남긴다. */
function makeCtx(intent, patternId, skeleton, env) {
  const pattern = PATTERNS[patternId], diagnostics = [], layout = [], unplaced = [];
  const slots = pattern.slots.map(s => ({id: s.id, accepts: s.accepts, min: s.min, max: s.max, nodes: [], source: null, reasons: []}));
  const ctx = {
    intent, pattern, patternId, skeleton, env, slots, diagnostics, layout, unplaced, content: intent.content, auto: [],
    slot: id => slots.find(s => s.id === id),
    fail: (code, path, message, alternatives = []) => diagnostics.push(diag(code, path, message, alternatives.length ? {alternatives} : {})),
    note: (rule, value, reason) => layout.push({rule, value, reason}),
    put(id, nodes, source, reason) { const s = ctx.slot(id); if (!s) return false; s.nodes.push(...nodes); s.source = s.source ?? source; if (reason) s.reasons.push(reason); return true; },
    states: [],
    /** 상태 화면 자리(계획 0.5.0): 구형 divider 노드가 렌더 뒤에 상태 패턴의 마크업으로 바뀐다. usage는 region(표·목록·차트 자리) 또는 status(페이지 머리 아래 안내). */
    stateNode(kind, usage, input, path) {
      const index = ctx.states.length;
      ctx.states.push({index, kind, usage, input: {...input}, path});
      return {type: 'divider', label: `platform-state-${index}`};
    },
    /** 자동 승격 후보를 더하고 컴포넌트 번호(요청 컴포넌트 뒤)를 돌려준다. */
    addAuto: spec => intent.components.length + ctx.auto.push(spec) - 1,
    skeletonOf: id => pattern.slots.find(s => s.id === id).from.map(i => clone(skeleton[i])),
  };
  return ctx;
}

function pageHeader(ctx) {
  const base = clone(ctx.skeleton[0]), c = ctx.content;
  if (c.title !== undefined) base.title = c.title;
  if (c.description !== undefined) base.description = c.description;
  if (c.actions !== undefined) base.actions = c.actions.map(action);
  return base;
}

const STATE_INPUT_KEYS = ['title', 'body', 'action', 'details'];
/** 상태 화면의 글: stateText의 title·body·action({label, href?})·details만 받는다. 그 밖의 키는 거부한다. */
function stateText(ctx, spec, path) {
  const t = spec?.stateText ?? {};
  if (!plain(t)) { ctx.fail('P_PAGE_CONTENT', `${path}.stateText`, 'stateText는 {title?, body?, action?, details?} 객체입니다'); return {}; }
  for (const k of Object.keys(t)) if (!STATE_INPUT_KEYS.includes(k)) ctx.fail('P_PAGE_CONTENT', `${path}.stateText.${k}`, `지원하지 않는 키: ${k}`, STATE_INPUT_KEYS);
  return t;
}
const REGION_STATES = ['empty', 'loading', 'error'];
/** 표·목록·차트의 상태. 명시한 state가 없고 데이터가 비었으면 empty. ready면 null. */
function regionState(ctx, spec, path, empty) {
  const st = spec.state ?? (empty ? 'empty' : 'ready');
  if (st === 'ready') return null;
  if (!REGION_STATES.includes(st)) { ctx.fail('P_PAGE_CONTENT', `${path}.state`, `state는 ready·${REGION_STATES.join('·')}입니다(받은 값: ${JSON.stringify(st)})`, ['ready', ...REGION_STATES]); return null; }
  return st;
}

const metricNode = k => ({type: 'metric', ...pick(k, ['label', 'value', 'detail', 'trend', 'delta'])});
function purposeMarker(ctx, purpose, content, extra = {}) {
  const index = ctx.addAuto({purpose, base: getPurposeFamily(purpose).bases[0], ...extra, content});
  return {$component: index};
}
// Unslotted requests retain legacy replacement semantics. A component explicitly
// placed in another slot is additional content, not a replacement for this slot.
const explicitPurpose = (ctx, id, slot) => ctx.intent.components.some(c => c.purpose === id && (c.slot === undefined || c.slot === slot));
const tableColumnKeys = (columns, i) => {
  const column = columns[i];
  const id = typeof column === 'string' ? `column-${i}` : column.id;
  const label = typeof column === 'string' ? column : column.label;
  // Only accept an unambiguous label alias; never consume another column's
  // canonical key or the reserved row id.
  const alias = typeof label === 'string' && label !== id && label !== 'id'
    && !columns.some((other, j) => j !== i && ((typeof other === 'string' ? `column-${j}` : other.id) === label || (typeof other === 'string' ? other : other.label) === label)) ? label : null;
  return {id, alias};
};
const tableCellValue = (row, columns, i) => {
  if (Array.isArray(row)) return row[i];
  const {id, alias} = tableColumnKeys(columns, i);
  return Object.hasOwn(row, id) ? row[id] : alias !== null && Object.hasOwn(row, alias) ? row[alias] : undefined;
};
const tablePurposeContent = (t, sourceRows = t.rows) => {
  const columns = t.columns.map((column, i) => {
    if (typeof column !== 'string') return column;
    const numeric = t.kind === 'analytic' && sourceRows.length > 0 && sourceRows.every(row => {
      const value = tableCellValue(row, t.columns, i);
      return typeof value === 'number' || (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value));
    });
    return {id: `column-${i}`, label: column, ...(numeric ? {kind: 'number'} : {})};
  });
  const rows = t.rows.map(row => {
    if (Array.isArray(row)) return Object.fromEntries(columns.map((col, i) => [col.id, String(row[i] ?? '')]));
    // Keep explicit row ids and unknown keys for the existing table validator.
    // Canonical column ids take precedence over display labels.
    const entries = new Map(Object.entries(row));
    columns.forEach((col, i) => {
      const {id, alias} = tableColumnKeys(t.columns, i);
      if (alias !== null && entries.has(alias)) {
        if (!entries.has(id)) entries.set(id, entries.get(alias));
        entries.delete(alias);
      }
    });
    return Object.fromEntries([...entries].map(([key, value]) => [key, String(value ?? '')]));
  });
  return {title: t.title ?? '표', ...(t.kind !== 'analytic' && t.showTitle === true ? {showTitle: true} : {}), ...(t.caption ? {note: t.caption} : {}), columns, rows, ...(t.totals ? {totals: t.totals} : {}), ...(t.totalLabel ? {totalLabel: t.totalLabel} : {}), ...(t.tones ? {tones: t.tones} : {})};
};

/** 필수 슬롯에 콘텐츠가 없으면 템플릿 뼈대의 내용을 넣는다(출처 skeleton으로 남는다). */
function fillSkeletonFor(ctx, ids) {
  for (const id of ids) {
    const s = ctx.slot(id);
    const explicitlyFilled = ctx.intent.components.some(c => c.slot === id && !(
      s && c.purpose && (explicitSectionInteraction(s, getPurposeFamily(c.purpose), c) && explicitSectionFit(s, getPurposeFamily(c.purpose), c)
        || !slotFit(s, nodeTypeOfBase(getPurposeFamily(c.purpose)?.bases[0])) && (explicitSectionFit(s, getPurposeFamily(c.purpose), c) || explicitWorkspaceFit(ctx, s, getPurposeFamily(c.purpose), c)))
    ));
    if (s && !s.nodes.length && s.min > 0 && !explicitlyFilled) ctx.put(id, ctx.skeletonOf(id), 'skeleton', '콘텐츠가 없어 템플릿 뼈대의 내용을 쓴다');
  }
}

function placedList(ctx, list, variant) {
  const keys = ['title', 'items', 'variant', 'state'];
  if (!plain(list) || (list.items !== undefined && !Array.isArray(list.items))) {
    ctx.fail('P_PAGE_CONTENT', '$.content.list', 'list는 {title?, items?, variant?, state?} 객체입니다');
    return null;
  }
  for (const key of Object.keys(list)) {
    if (!keys.includes(key)) ctx.fail('P_PAGE_CONTENT', `$.content.list.${key}`, `지원하지 않는 목록 키: ${key}`, keys);
  }
  return {type: 'list', title: list.title ?? '목록', items: list.items ?? [], variant: list.variant ?? variant, ...pick(list, ['state'])};
}

function fillMobile(ctx) {
  const c = ctx.content;
  const formPage = ctx.patternId === 'mobile-form';
  const bodyKey = formPage ? 'form' : 'list';
  const allowed = [...COMMON_PAGE_CONTENT, bodyKey];
  if (formPage) allowed.push('notice');
  for (const key of Object.keys(c)) {
    if (!allowed.includes(key)) ctx.unplaced.push({what: `$.content.${key}`, reason: `${ctx.patternId} 패턴에는 ${key} 콘텐츠를 놓을 칸이 없습니다`, alternatives: formPage ? ['pattern: mobile-navigation'] : ['pattern: mobile-form', 'pattern: dashboard-grid']});
  }

  const body = c[bodyKey];
  const explicitHeader = [c.title, c.description, c.actions, body].some(value => value !== undefined);
  const header = explicitHeader ? {type: 'page-header', title: c.title ?? body?.title ?? ctx.skeleton[0].title, ...pick(c, ['description'])} : pageHeader(ctx);
  if (c.actions !== undefined) {
    if (!Array.isArray(c.actions) || !c.actions.every(plain)) ctx.fail('P_PAGE_CONTENT', '$.content.actions', 'actions는 {label, href?, variant?} 배열입니다');
    else header.actions = c.actions.map(action);
  }
  ctx.put('header', [header], explicitHeader ? 'content' : 'skeleton');

  if (formPage) {
    if (body !== undefined) {
      if (!plain(body) || Object.hasOwn(body, 'type')) ctx.fail('P_PAGE_CONTENT', '$.content.form', 'form은 {title, fields, submitLabel, intro?, variant?} 객체입니다');
      else ctx.put('form', [{...body, type: 'form'}], 'content');
    }
    if (c.notice !== undefined) {
      if (!plain(c.notice)) ctx.fail('P_PAGE_CONTENT', '$.content.notice', 'notice는 {title, body?, tone?} 객체입니다');
      else ctx.put('help', [{tone: 'info', ...c.notice, type: 'notice'}], 'content');
    }
    fillSkeletonFor(ctx, ['form']);
  } else {
    if (body !== undefined) {
      const list = placedList(ctx, body, 'divided');
      if (list) ctx.put('items', [list], 'content');
    }
    fillSkeletonFor(ctx, ['items']);
  }
}

const CHART_INPUT_FIELDS = Object.freeze(['title', 'caption', 'unit', 'categories', 'series', 'xLabel', 'yLabel', 'axis', 'dataType', 'grid', 'labels', 'legend', 'density', 'responsive', 'bins']);
function chartNode(ctx, spec, i) {
  const path = `$.content.charts[${i}]`;
  if (!plain(spec)) { ctx.fail('P_PAGE_CHART', path, '차트는 프리셋 또는 차트 데이터 객체입니다'); return null; }
  const allowed = new Set(['preset', 'kind', 'state', 'stateText', ...CHART_INPUT_FIELDS]);
  for (const k of Object.keys(spec)) if (!allowed.has(k)) { ctx.fail('P_PAGE_CHART', path + '.' + k, '지원하지 않는 차트 속성: ' + k); return null; }
  if (spec.preset !== undefined && (typeof spec.preset !== 'string' || !spec.preset.trim())) { ctx.fail('P_PAGE_CHART', path + '.preset', '프리셋 id는 비어 있지 않은 문자열입니다'); return null; }
  if (spec.kind !== undefined && typeof spec.kind !== 'string') { ctx.fail('P_PAGE_CHART', path + '.kind', 'kind는 문자열입니다'); return null; }
  for (const k of ['categories', 'series']) if (spec[k] !== undefined && !Array.isArray(spec[k])) { ctx.fail('P_PAGE_CHART', path + '.' + k, k + '는 배열입니다'); return null; }
  if (spec.axis !== undefined && !plain(spec.axis)) { ctx.fail('P_PAGE_CHART', path + '.axis', 'axis는 객체입니다'); return null; }
  const id = spec.preset ? (spec.preset.startsWith('chart-preset:') ? spec.preset : `chart-preset:${spec.preset}`) : null;
  const data = pick(spec, CHART_INPUT_FIELDS);
  let node;
  if (id) {
    node = resolveChartPreset(id, data);
    if (node.errors) { ctx.fail('P_PAGE_CHART', path, node.errors.map(e => e.message).join(' ')); return null; }
    if (spec.kind !== undefined && spec.kind !== node.kind) { ctx.fail('P_PAGE_CHART', path + '.kind', '프리셋의 차트 형태를 다른 kind로 변경할 수 없습니다'); return null; }
    ctx.note('chart', id, `차트 프리셋 ${id}(${node.kind})를 그대로 배치한다. 프로파일 차트 형태 제한은 이 경로에 없다`);
  } else {
    node = {type: 'chart', kind: spec.kind ?? 'bar', ...data};
    const required = ['title', 'caption', 'series', ...(['scatter', 'bubble', 'histogram'].includes(node.kind) ? [] : ['categories'])];
    for (const f of required) if (node[f] === undefined) { ctx.fail('P_PAGE_CHART', path + '.' + f, '프리셋 없이 차트를 놓으려면 ' + f + '가 필요합니다'); return null; }
  }
  return node;
}

// ---- 관리 화면(설정) ------------------------------------------------------------------------------------------------
function fillAdminSettings(ctx) {
  const c = ctx.content;
  ctx.put('header', [pageHeader(ctx)], c.title !== undefined || c.description !== undefined || c.actions !== undefined ? 'content' : 'skeleton');

  if (c.kpis !== undefined) {
    ctx.unplaced.push({what: '$.content.kpis', reason: 'admin-settings 패턴은 KPI 격자 칸이 없습니다. 지표 표시가 필요하면 dashboard-grid 패턴을 쓰세요', alternatives: ['pattern: dashboard-grid']});
  }
  if (c.charts !== undefined && !Array.isArray(c.charts)) {
    ctx.fail('P_PAGE_CHART', '$.content.charts', 'charts는 차트 객체 배열입니다');
  } else if (c.charts?.length > 0) {
    ctx.unplaced.push({what: '$.content.charts', reason: 'admin-settings 패턴은 차트 칸이 없습니다. 차트가 필요하면 dashboard-grid 패턴을 쓰세요', alternatives: ['pattern: dashboard-grid']});
  }
  if (c.table !== undefined) {
    ctx.unplaced.push({what: '$.content.table', reason: 'admin-settings 패턴은 데이터 표 칸이 없습니다. 표 작업이 필요하면 erp-workspace 또는 dashboard-grid 패턴을 쓰세요', alternatives: ['pattern: erp-workspace', 'pattern: dashboard-grid']});
  }

  const panels = [];
  if (c.list !== undefined) {
    if (!plain(c.list)) {
      ctx.fail('P_PAGE_CONTENT', '$.content.list', 'list는 {title?, items?, variant?, state?, stateText?} 객체입니다');
    } else {
      const listState = regionState(ctx, c.list, '$.content.list', !(c.list.items?.length));
      if (listState) panels.push(ctx.stateNode(listState, 'region', stateText(ctx, c.list, '$.content.list'), '$.content.list'));
      else if (!Array.isArray(c.list.items)) ctx.fail('P_PAGE_CONTENT', '$.content.list.items', 'ready 목록의 items는 배열입니다');
      else panels.push({type: 'list', title: c.list.title ?? '목록', items: c.list.items, variant: c.list.variant ?? 'card'});
    }
  }
  if (c.sections !== undefined) {
    if (!Array.isArray(c.sections) || !c.sections.length || c.sections.some(s => !plain(s) || typeof s.title !== 'string' || typeof s.body !== 'string')) {
      ctx.fail('P_PAGE_CONTENT', '$.content.sections', 'sections는 {title, body} 배열입니다');
    } else {
      // Settings pages require a real form/list/properties node, not prose
      // alone. Use the caller's sections as the settings list; never fill
      // the contract with invented template data. Preserve long bodies in
      // prose instead of truncating them to the list description limit.
      const hasList = panels.some(panel => panel.type === 'list');
      if (!hasList && c.sections.length <= ctx.slot('panels').max - panels.length) {
        const long = c.sections.some(s => s.body.length > 300);
        const overview = {type: 'list', title: '설정 항목', variant: 'divided', items: c.sections.map(s => ({title: s.title, ...(!long ? {description: s.body} : {})}))};
        if (long) {
          panels.push({type: 'section', title: '설정 안내', children: [overview, ...c.sections.map(s => ({type: 'prose', title: s.title, body: s.body}))]});
        } else {
          panels.push(overview);
        }
      } else {
        for (const s of c.sections) {
          panels.push({type: 'section', title: s.title, children: [{type: 'prose', title: s.title, body: s.body}]});
        }
      }
    }
  }

  if (panels.length) {
    const slotMax = ctx.slot('panels').max;
    if (panels.length > slotMax) {
      ctx.fail('P_PAGE_OVERFLOW', '$.content.sections', `설정 패널 수(${panels.length}개)가 패널 칸 상한(${slotMax}개)을 넘습니다`);
    } else {
      ctx.put('panels', panels, 'content');
    }
  } else {
    fillSkeletonFor(ctx, ['panels']);
  }

  if (c.notice !== undefined) {
    if (!plain(c.notice) || typeof c.notice.title !== 'string') {
      ctx.fail('P_PAGE_CONTENT', '$.content.notice', 'notice는 {title, body?, tone?} 입니다');
    } else {
      ctx.put('status', [{type: 'notice', tone: c.notice.tone ?? 'info', variant: 'inline', ...pick(c.notice, ['title', 'body', 'tone'])}], 'content');
    }
  } else {
    fillSkeletonFor(ctx, ['status']);
  }

  fillSkeletonFor(ctx, ['header']);
}

// ---- 업무 대시보드 --------------------------------------------------------------------------------------------------
function fillDashboard(ctx) {
  if (MOBILE_PATTERNS.includes(ctx.patternId)) return fillMobile(ctx);
  if (ctx.intent.context === 'mobile-app') {
    const allowed = [...COMMON_PAGE_CONTENT, 'list', 'sections', 'kpis', 'charts', 'table'];
    if (ctx.patternId === 'admin-settings') allowed.push('notice');
    for (const key of Object.keys(ctx.content)) {
      if (!allowed.includes(key)) ctx.unplaced.push({what: `$.content.${key}`, reason: `${ctx.patternId} 패턴에는 ${key} 콘텐츠를 놓을 칸이 없습니다`, alternatives: key === 'form' ? ['pattern: mobile-form'] : []});
    }
  }
  if (ctx.patternId === 'admin-settings') return fillAdminSettings(ctx);
  const c = ctx.content, hasWork = ctx.patternId === 'erp-workspace';
  if (c.notice !== undefined && ctx.intent.context !== 'mobile-app') {
    ctx.unplaced.push({what: '$.content.notice', reason: '설정 안내문은 admin-settings 패턴에서 지원합니다', alternatives: ['pattern: admin-settings']});
  }
  if (c.sections !== undefined) {
    ctx.unplaced.push({what: '$.content.sections', reason: `${ctx.patternId} 패턴은 설정 본문 섹션을 받지 않습니다. 설정 패턴(admin-settings)만 sections를 배치합니다`, alternatives: ['pattern: admin-settings']});
  }
  ctx.put('header', [pageHeader(ctx)], c.title !== undefined || c.description !== undefined || c.actions !== undefined ? 'content' : 'skeleton');
  let kpis = null;
  if (c.kpis !== undefined) {
    if (!Array.isArray(c.kpis) || c.kpis.length < 2) ctx.fail('P_PAGE_CONTENT', '$.content.kpis', `KPI는 2개 이상 ${GRID_MAX}개 이하의 배열입니다(격자의 최소 칸 수가 2). 받은 개수: ${Array.isArray(c.kpis) ? c.kpis.length : '배열 아님'}`);
    else if (c.kpis.length > GRID_MAX) ctx.fail('P_PAGE_OVERFLOW', '$.content.kpis', `KPI ${c.kpis.length}개는 한 격자(최대 ${GRID_MAX}칸)에 담을 수 없습니다. 지표를 줄이거나 표로 옮기세요`);
    else {
      const columns = columnsFor(c.kpis.length), rows = Math.ceil(c.kpis.length / COLUMN_COUNT[columns]);
      if (!explicitPurpose(ctx, 'purpose:card.kpi', ctx.patternId === 'erp-workspace' ? 'work' : 'kpis')) kpis = {type: 'grid', columns, children: c.kpis.map(k => purposeMarker(ctx, 'purpose:card.kpi', pick(k, ['label', 'value', 'unit', 'delta', 'deltaDirection', 'caption', 'series', 'href', 'message'])))};
      ctx.note('kpis.columns', columns, `KPI ${c.kpis.length}개 → ${COLUMN_COUNT[columns]}열 ${rows}줄(마지막 줄에 한 칸만 남지 않게)`);
    }
  }
  // 표: 행 수가 표 변형·툴바·밀도·쪽 나눔을 정한다
  let table = null, toolbar = null, paging = null;
  if (c.table !== undefined) {
    const t = c.table;
    if (!plain(t) || !Array.isArray(t.columns) || !Array.isArray(t.rows) || t.columns.length < 2 || t.columns.length > 8) ctx.fail('P_PAGE_CONTENT', '$.content.table', '표는 {title, columns: 2~8개, rows: [[…]]} 입니다');
    else if (t.kind !== undefined && !['business', 'analytic'].includes(t.kind)) ctx.fail('P_PAGE_CONTENT', '$.content.table.kind', 'kind는 business 또는 analytic입니다');
    else if (regionState(ctx, t, '$.content.table', t.rows.length === 0)) {
      const st = regionState(ctx, t, '$.content.table', t.rows.length === 0);
      table = ctx.stateNode(st, 'region', stateText(ctx, t, '$.content.table'), '$.content.table');
      ctx.note('table.state', st, `표가 ${st} 상태라 표 자리에 ${st} 상태 패턴을 둔다(툴바·페이지네이션은 두지 않는다)`);
    } else {
      const n = t.rows.length, paged = n > TABLE_PAGE_ROWS, shown = paged ? t.rows.slice(0, TABLE_PAGE_ROWS) : t.rows, title = t.title ?? '표';
      const purpose = t.kind === 'analytic' ? 'purpose:table.analytic' : t.kind === 'business' ? 'purpose:table.business' : 'purpose:table.business';
      if (!explicitPurpose(ctx, purpose, hasWork ? 'work' : 'detail')) {
        const source = {...t, rows: shown};
        const content = tablePurposeContent(source, t.rows);
        table = purposeMarker(ctx, purpose, {...content, ...(t.bulkActions ? {bulkActions: t.bulkActions} : {})}, {variant: purpose === 'purpose:table.analytic' ? {summary: t.totals ? 'footer' : 'none', bars: 'inline'} : {toolbar: t.bulkActions?.length ? 'bulk' : 'none'}, props: {sortable: t.sortable !== false, ...(purpose === 'purpose:table.business' ? {selectable: t.selectable !== false} : {})}});
      }
      ctx.note('table.purpose', purpose, purpose === 'purpose:table.analytic' ? `표 ${n}행의 수치 비교를 분석형 표로 표현한다` : `표 ${n}행을 선택·정렬하는 업무형 표로 표현한다`);
      if (n > TABLE_TOOLBAR_ROWS) {
        const last = t.columns.length - 1;
        const values = [...new Set(t.rows.map(r => String(tableCellValue(r, t.columns, last) ?? '')).filter(v => v && v !== '전체'))].sort().slice(0, 4);
        toolbar = {type: 'filter-bar', placeholder: `${title} 검색`, filters: ['전체', ...(values.length ? values : ['최근'])].slice(0, 5), selected: 0};
        ctx.note('table.toolbar', 'filter-bar', `표 ${n}행은 찾고 거를 수 있도록 검색·필터 줄을 둔다`);
      }
      if (paged) {
        const pages = Math.ceil(n / TABLE_PAGE_ROWS);
        if (pages > 50) ctx.fail('P_PAGE_OVERFLOW', '$.content.table', `표 ${n}행은 ${pages}쪽이 되어 페이지네이션 상한(50쪽)을 넘습니다. 행을 ${TABLE_PAGE_ROWS * 50}개 이하로 줄이세요`);
        paging = {type: 'pagination', pages, current: 1};
        ctx.note('table.pages', String(pages), `표 ${n}행은 한 쪽 ${TABLE_PAGE_ROWS}행씩 ${pages}쪽이다. 이 화면은 1쪽(${shown.length}행)이고 쪽 이동은 페이지네이션이 맡는다`);
      }
    }
  }
  const charts = (Array.isArray(c.charts) ? c.charts : []).map((s, i) => {
    const st = plain(s) && s.state !== undefined ? regionState(ctx, s, `$.content.charts[${i}]`, false) : null;
    if (!st) return chartNode(ctx, s, i);
    if (c.charts.length !== 1 || c.list !== undefined) { ctx.fail('P_PAGE_CONTENT', `$.content.charts[${i}].state`, '차트의 상태 화면은 차트가 하나이고 목록이 없을 때 단독 배치로만 둡니다(격자·보조 영역 안에는 상태 화면을 넣을 수 없습니다)'); return null; }
    ctx.note('chart.state', st, `차트가 ${st} 상태라 차트 자리에 ${st} 상태 패턴을 둔다`);
    return ctx.stateNode(st, 'region', stateText(ctx, s, `$.content.charts[${i}]`), `$.content.charts[${i}]`);
  });
  if (c.charts !== undefined && !Array.isArray(c.charts)) ctx.fail('P_PAGE_CHART', '$.content.charts', 'charts는 배열입니다');
  const listState = c.list !== undefined ? regionState(ctx, c.list, '$.content.list', !(c.list.items?.length)) : null;
  if (listState && charts.filter(Boolean).length) ctx.fail('P_PAGE_CONTENT', '$.content.list.state', '목록의 상태 화면은 차트가 없을 때 단독 배치로만 둡니다(보조 영역 안에는 상태 화면을 넣을 수 없습니다)');
  const list = c.list === undefined ? null : listState ? ctx.stateNode(listState, 'region', stateText(ctx, c.list, '$.content.list'), '$.content.list') : {type: 'list', title: c.list.title ?? '목록', items: c.list.items, variant: 'card'};

  if (!hasWork) {
    if (kpis) ctx.put('kpis', [kpis], 'content'); else if (!explicitPurpose(ctx, 'purpose:card.kpi', ctx.patternId === 'erp-workspace' ? 'work' : 'kpis')) fillSkeletonFor(ctx, ['kpis']);
    // 인사이트 칸: 차트 1개는 그대로, 2개 이상은 격자. 목록이 함께 있으면 본문+보조 영역으로 묶는다.
    const goodCharts = charts.filter(Boolean);
    if (goodCharts.length > 6) ctx.fail('P_PAGE_OVERFLOW', '$.content.charts', `차트 ${goodCharts.length}개는 인사이트 칸에 담을 수 없습니다(최대 6개). 차트를 줄이세요`);
    else if (goodCharts.length) {
      const main = goodCharts.length === 1 ? goodCharts[0] : {type: 'grid', columns: chartColumnsFor(goodCharts.length), children: goodCharts};
      if (goodCharts.length > 1) ctx.note('charts.columns', main.columns, `차트 ${goodCharts.length}개 → ${COLUMN_COUNT[main.columns]}열 격자`);
      if (list) { ctx.put('insights', [{type: 'aside', side: 'end', label: list.title, size: 'narrow', children: [main, list]}], 'content'); ctx.note('insights', 'aside', '차트와 목록이 함께 있어 본문+보조 영역으로 묶는다'); }
      else ctx.put('insights', [main], 'content');
    } else if (list && !table) ctx.put('detail', [list], 'content', '표가 없어 목록을 상세 칸에 둔다');
    else if (list) ctx.unplaced.push({what: '$.content.list', reason: '인사이트 칸은 차트가 있을 때만 목록을 보조 영역으로 받고, 상세 칸은 표가 이미 차지했습니다. 차트를 함께 주거나 표를 빼세요', alternatives: ['content.charts와 함께 list', 'content.table 제거']});
    if (paging) { ctx.fail('P_PAGE_SLOT', '$.content.table', `표 ${c.table.rows.length}행은 쪽 단위(${TABLE_PAGE_ROWS}행)로 나눠야 하는데 dashboard-grid에는 페이지네이션 칸이 없습니다. 표를 ${TABLE_PAGE_ROWS}행 이하로 줄이거나 차트 없이 erp-workspace 패턴을 쓰세요`, ['content.table.rows ≤ 20', 'pattern: erp-workspace']); return; }
    if (table && toolbar) ctx.note('pattern.toolbar', 'none', 'dashboard-grid에는 툴바 칸이 없어 검색·필터 줄은 표 바로 위에 둔다');
    if (table) ctx.put('detail', [...(toolbar ? [toolbar] : []), table], 'content');
    fillSkeletonFor(ctx, ['insights']);
  } else {
    if (toolbar) ctx.put('toolbar', [toolbar], 'content');
    if (paging) ctx.put('footer', [paging], 'content');
    const work = [...(kpis ? [kpis] : []), ...(table ? [table] : []), ...(list && !(kpis && table) ? [list] : [])];
    if (work.length) ctx.put('work', work, 'content'); else fillSkeletonFor(ctx, ['work']);
    if (charts.filter(Boolean).length) ctx.unplaced.push({what: '$.content.charts', reason: 'erp-workspace의 작업 칸은 표·목록·격자·보조 영역만 최대 2개 받고, KPI와 표가 이미 차지했습니다. 차트가 필요하면 dashboard-grid 패턴을 쓰세요', alternatives: ['pattern: dashboard-grid']});
    if (table && !ctx.slot('toolbar').nodes.length && c.table?.rows?.length > TABLE_TOOLBAR_ROWS) ctx.note('toolbar', 'missing', '툴바 칸이 비었다');
    if (kpis && list && table) ctx.unplaced.push({what: '$.content.list', reason: '작업 칸이 KPI 격자와 표로 가득 찼습니다', alternatives: ['list 제거']});
    else if (table && list) ctx.note('work.list', 'additional', '표와 목록을 두 작업 영역에 함께 배치한다');
  }
  fillSkeletonFor(ctx, ['header']);
}

/** 페이지 머리 아래 상태 안내(content.status: {state, title?, body?, action?}). 모든 목적이 같은 방식으로 받는다. */
function fillStatus(ctx) {
  const st = ctx.content.status;
  if (st === undefined) return;
  if (!plain(st) || !STATE_KINDS.includes(st.state)) { ctx.fail('P_PAGE_CONTENT', '$.content.status', `status는 {state: ${STATE_KINDS.join('·')}, title?, body?, action?} 입니다`, STATE_KINDS); return; }
  for (const k of Object.keys(st)) if (k !== 'state' && !STATE_INPUT_KEYS.includes(k)) ctx.fail('P_PAGE_CONTENT', `$.content.status.${k}`, `지원하지 않는 키: ${k}`, STATE_INPUT_KEYS);
  // 랜딩은 히어로가 page-header 바로 다음이어야 하므로(HERO_POSITION) 히어로 뒤에 둔다. 나머지는 페이지 머리 바로 아래다.
  const host = ctx.slot(ctx.intent.purpose === 'saas-landing' ? 'hero' : 'header');
  if (host) host.nodes.push(ctx.stateNode(st.state, 'status', pick(st, STATE_INPUT_KEYS), '$.content.status'));
}

// ---- SaaS 랜딩 -----------------------------------------------------------------------------------------------------
function fillLanding(ctx) {
  const c = ctx.content;
  ctx.put('header', [pageHeader(ctx)], c.title !== undefined || c.description !== undefined || c.actions !== undefined ? 'content' : 'skeleton');
  if (c.hero !== undefined) {
    const h = c.hero;
    if (!plain(h) || typeof h.title !== 'string') ctx.fail('P_PAGE_CONTENT', '$.content.hero', 'hero는 {title, body?, eyebrow?, action?, secondaryAction?, variant?} 입니다');
    else ctx.put('hero', [{type: 'hero', variant: h.variant ?? 'centered', ...pick(h, ['eyebrow', 'title', 'body']), ...(h.action ? {action: action(h.action)} : {}), ...(h.secondaryAction ? {secondaryAction: action({variant: 'secondary', ...h.secondaryAction})} : {})}], 'content');
  } else fillSkeletonFor(ctx, ['hero']);
  const sections = [];
  if (c.features !== undefined) {
    const f = c.features;
    if (!Array.isArray(f) || f.length < 2) ctx.fail('P_PAGE_CONTENT', '$.content.features', `기능은 2개 이상의 배열입니다(격자의 최소 칸 수가 2). 받은 개수: ${Array.isArray(f) ? f.length : '배열 아님'}`);
    else {
      const slotMax = ctx.slot('sections').max, per = GRID_MAX, chunks = [];
      for (let i = 0; i < f.length; i += per) chunks.push(f.slice(i, i + per));
      if (chunks.at(-1).length === 1 && chunks.length > 1) chunks.at(-2).length > 2 && chunks.at(-1).unshift(chunks.at(-2).pop());
      let featureOffset = 0;
      chunks.forEach((chunk, ci) => {
        const columns = columnsFor(chunk.length);
        if (!explicitPurpose(ctx, 'purpose:card.feature', 'sections')) {
          const children = chunk.map((x, i) => purposeMarker(ctx, 'purpose:card.feature', {icon: x.icon ?? 'shield', title: x.title, body: x.body, ...(x.href ? {href: x.href} : {}), ...(x.linkLabel ? {linkLabel: x.linkLabel} : {})}, {id: `feature-${featureOffset + i + 1}`}));
          sections.push({type: 'section', title: ci === 0 ? c.featuresTitle ?? '핵심 기능' : `${c.featuresTitle ?? '핵심 기능'} ${ci + 1}`, children: [{type: 'grid', columns, children}]});
        }
        ctx.note(`features[${ci}].columns`, columns, `기능 ${chunk.length}개 → ${COLUMN_COUNT[columns]}열 ${Math.ceil(chunk.length / COLUMN_COUNT[columns])}줄`);
        featureOffset += chunk.length;
      });
      if (!explicitPurpose(ctx, 'purpose:card.feature', 'sections') && sections.length > slotMax) ctx.fail('P_PAGE_OVERFLOW', '$.content.features', `기능 ${f.length}개는 구역 ${sections.length}개가 필요하지만 이 패턴의 구역 칸은 최대 ${slotMax}개입니다`);
    }
  }
  if (c.quotes !== undefined) {
    const q = c.quotes;
    if (!Array.isArray(q) || !q.length) ctx.fail('P_PAGE_CONTENT', '$.content.quotes', 'quotes는 비어 있지 않은 배열입니다');
    else if (q.length > GRID_MAX) ctx.fail('P_PAGE_OVERFLOW', '$.content.quotes', `후기 ${q.length}개는 한 격자 최대 ${GRID_MAX}개를 넘습니다. 후기를 나누거나 개수를 줄이세요`);
    else {
      const nodes = q.map(x => ({type: 'quote', ...pick(x, ['quote', 'author', 'role'])}));
      sections.push(nodes.length === 1 ? nodes[0] : {type: 'grid', columns: nodes.length === 2 ? 'two' : 'three', children: nodes});
    }
  }
  if (c.pricing !== undefined) {
    if (!Array.isArray(c.pricing) || c.pricing.length < 2) ctx.fail('P_PAGE_CONTENT', '$.content.pricing', 'pricing은 2개 이상의 요금제 배열입니다');
    else if (c.pricing.length > GRID_MAX && !explicitPurpose(ctx, 'purpose:card.pricing', 'sections')) ctx.fail('P_PAGE_OVERFLOW', '$.content.pricing', `요금제 ${c.pricing.length}개는 한 격자 최대 ${GRID_MAX}개를 넘습니다`);
    else if (!explicitPurpose(ctx, 'purpose:card.pricing', 'sections')) sections.push({type: 'section', title: c.pricingTitle ?? '요금제', children: [{type: 'grid', columns: columnsFor(c.pricing.length), children: c.pricing.map((x, i) => purposeMarker(ctx, 'purpose:card.pricing', pick(x, ['plan', 'price', 'period', 'description', 'features', 'ctaLabel', 'badge']), {id: `plan-${i + 1}`}))}]});
  }
  if (c.faq !== undefined) {
    if (!Array.isArray(c.faq) || c.faq.length < 2 || c.faq.length > 10) ctx.fail('P_PAGE_CONTENT', '$.content.faq', `자주 묻는 질문은 2~10개입니다(받은 개수: ${Array.isArray(c.faq) ? c.faq.length : '배열 아님'})`);
    else sections.push({type: 'faq', title: '자주 묻는 질문', layout: c.faq.length > 4 ? 'split' : 'stack', items: c.faq.map(x => pick(x, ['question', 'answer']))});
  }
  if (sections.length) ctx.put('sections', sections, 'content'); else fillSkeletonFor(ctx, ['sections']);
  if (c.cta !== undefined) {
    if (!plain(c.cta) || typeof c.cta.title !== 'string') ctx.fail('P_PAGE_CONTENT', '$.content.cta', 'cta는 {title, body?, action} 입니다');
    else ctx.put('closing', [{type: 'cta', tone: 'brand', ...pick(c.cta, ['title', 'body']), action: action(c.cta.action ?? {label: '시작하기'})}], 'content');
  }
}

// ---- 에디토리얼·문서 -------------------------------------------------------------------------------------------------
function fillEditorial(ctx) {
  const c = ctx.content, docs = ctx.patternId === 'docs-reference';
  ctx.put('header', [pageHeader(ctx)], c.title !== undefined || c.description !== undefined ? 'content' : 'skeleton');
  const secs = c.sections;
  if (c.articles !== undefined && (!Array.isArray(c.articles) || c.articles.length < 2)) ctx.fail('P_PAGE_CONTENT', '$.content.articles', 'articles는 2개 이상의 글 배열입니다');
  if (Array.isArray(c.articles) && c.articles.length > GRID_MAX && !explicitPurpose(ctx, 'purpose:card.article', 'body')) {
    ctx.fail('P_PAGE_OVERFLOW', '$.content.articles', `글 ${c.articles.length}개는 한 격자 최대 ${GRID_MAX}개를 넘습니다`);
    return;
  }
  if (secs !== undefined && (!Array.isArray(secs) || !secs.length || secs.some(s => !plain(s) || typeof s.title !== 'string' || typeof s.body !== 'string'))) { ctx.fail('P_PAGE_CONTENT', '$.content.sections', 'sections는 {title, body} 배열입니다'); return; }
  const socialList = ctx.intent.context === 'social' && c.list !== undefined;
  if (c.list !== undefined && !socialList) ctx.unplaced.push({what: '$.content.list', reason: '게시물 목록은 social 도메인의 editorial-article 패턴에서 지원합니다', alternatives: ['context: social', 'pattern: editorial-article']});
  const leadText = socialList && !secs?.length && c.lead === undefined ? c.description : c.lead;
  const lead = leadText !== undefined ? {type: 'prose', title: '개요', body: leadText, variant: 'lead'} : null;
  const prose = s => ({type: 'prose', title: s.title, body: s.body});
  if (!docs) {
    const nodes = [];
    if (Array.isArray(c.articles) && c.articles.length >= 2 && !explicitPurpose(ctx, 'purpose:card.article', 'body')) nodes.push({type: 'grid', columns: columnsFor(Math.min(c.articles.length, GRID_MAX)), children: c.articles.map((a, i) => purposeMarker(ctx, 'purpose:card.article', pick(a, ['eyebrow', 'title', 'excerpt', 'author', 'date', 'readTime', 'mediaIcon', 'href', 'message']), {id: `article-${i + 1}`}))});
    if (lead) nodes.push(lead);
    (secs ?? []).forEach((s, i) => nodes.push(prose(s, i)));
    if (socialList) {
      if (!lead && !secs?.length) ctx.fail('P_PAGE_CONTENT', '$.content.list', '글 패턴에서 게시물 목록을 배치하려면 description, lead 또는 sections로 읽을 본문을 함께 주세요');
      const list = placedList(ctx, c.list, 'divided');
      if (list) nodes.push(list);
    }
    if (nodes.length) {
      const slotMax = ctx.slot('body').max;
      if (nodes.length > slotMax) ctx.fail('P_PAGE_OVERFLOW', '$.content.sections', `본문 구역 ${nodes.length}개(리드 포함)는 에디토리얼 패턴의 본문 칸(최대 ${slotMax}개)을 넘습니다. 문서 패턴(docs-reference)이 더 많은 구역을 받습니다`);
      else { ctx.put('body', nodes, 'content'); ctx.note('body.sections', String(nodes.length), `본문 ${nodes.length}개를 제목 있는 글(prose)로 차례로 놓는다`); }
    } else fillSkeletonFor(ctx, ['body', 'lead']);
    if (c.notice !== undefined) {
      if (!plain(c.notice) || typeof c.notice.title !== 'string') ctx.fail('P_PAGE_CONTENT', '$.content.notice', 'notice는 {title, body?, tone?} 객체입니다');
      else ctx.put('aside', [{type: 'notice', tone: 'info', variant: 'inline', ...pick(c.notice, ['title', 'body', 'tone'])}], 'content');
    }
  } else {
    if (socialList) ctx.unplaced.push({what: '$.content.list', reason: '게시물 목록은 social의 editorial-article 패턴에서 배치합니다', alternatives: ['pattern: editorial-article']});
    if (c.notice !== undefined) ctx.unplaced.push({what: '$.content.notice', reason: 'docs-reference에는 안내문 전용 칸이 없습니다', alternatives: ['pattern: editorial-article']});
    // 문서: 본문 한 구역 안에 항목을 쌓는다(구역 하나는 자식을 최대 12개 받는다)
    const items = [...(lead ? [lead] : []), ...(secs ?? []).map(prose)];
    if (Array.isArray(c.articles) && c.articles.length >= 2 && !explicitPurpose(ctx, 'purpose:card.article', 'body')) items.push({type: 'grid', columns: columnsFor(Math.min(c.articles.length, GRID_MAX)), children: c.articles.map((a, i) => purposeMarker(ctx, 'purpose:card.article', pick(a, ['eyebrow', 'title', 'excerpt', 'author', 'date', 'readTime', 'mediaIcon', 'href', 'message']), {id: `article-${i + 1}`}))});
    if (items.length) {
      const per = 12, groups = [];
      for (let i = 0; i < items.length; i += per) groups.push(items.slice(i, i + per));
      if (groups.length > ctx.slot('body').max) ctx.fail('P_PAGE_OVERFLOW', '$.content.sections', `문서 구역 ${items.length}개는 본문 칸(구역 ${ctx.slot('body').max}개 × ${per}항목)을 넘습니다`);
      else { ctx.put('body', groups.map((g, gi) => ({type: 'section', title: gi === 0 ? c.title ?? '문서' : `${c.title ?? '문서'} ${gi + 1}`, children: g})), 'content'); ctx.note('body.sections', String(items.length), `문서 항목 ${items.length}개를 구역 ${groups.length}개에 쌓는다`); }
    } else fillSkeletonFor(ctx, ['body']);
  }
}

// ---- 커머스 -------------------------------------------------------------------------------------------------------
function fillCommerce(ctx) {
  const c = ctx.content, listing = ctx.patternId === 'commerce-listing';
  ctx.put('header', [pageHeader(ctx)], c.title !== undefined || c.description !== undefined ? 'content' : 'skeleton');
  if (!listing) {
    if (c.products !== undefined) ctx.unplaced.push({what: '$.content.products', reason: `${ctx.patternId} 패턴은 상품 목록 칸이 없습니다(상품 목록은 commerce-listing)`, alternatives: ['pattern: commerce-listing']});
    fillSkeletonFor(ctx, ctx.pattern.slots.map(s => s.id).filter(id => id !== 'header'));
    return;
  }
  if (c.products !== undefined) {
    const p = c.products;
    if (!Array.isArray(p) || p.length < 2) { ctx.fail('P_PAGE_CONTENT', '$.content.products', `상품은 2개 이상의 배열입니다(격자의 최소 칸 수가 2). 받은 개수: ${Array.isArray(p) ? p.length : '배열 아님'}`); return; }
    const shown = p.slice(0, PRODUCTS_PER_PAGE), pages = Math.ceil(p.length / PRODUCTS_PER_PAGE), columns = columnsFor(shown.length);
    if (!explicitPurpose(ctx, 'purpose:card.product', 'catalog')) {
      const cards = shown.map((x, i) => purposeMarker(ctx, 'purpose:card.product', {title: x.title, price: x.price, ...(x.listPrice ? {originalPrice: x.listPrice} : {}), ...(x.badge ? {badge: x.badge} : {}), ...(x.rating !== undefined ? {rating: x.rating} : {}), ...(x.reviews ? {reviews: x.reviews} : {}), ...(x.visual ? {mediaIcon: x.visual} : {}), ...(x.href ? {href: x.href} : {}), ...(x.body || x.meta ? {message: x.body ?? x.meta} : {})}, {id: `product-${i + 1}`}));
      ctx.put('catalog', [{type: 'grid', columns, children: cards}], 'content');
    }
    ctx.note('products.columns', columns, `상품 ${shown.length}개 → ${COLUMN_COUNT[columns]}열 ${Math.ceil(shown.length / COLUMN_COUNT[columns])}줄`);
    if (pages > 1) {
      ctx.put('footer', [{type: 'pagination', pages, current: 1}], 'content');
      ctx.note('products.pages', String(pages), `상품 ${p.length}개는 한 쪽에 ${PRODUCTS_PER_PAGE}개씩 ${pages}쪽이다. 이 화면은 1쪽(${shown.length}개)이고 나머지는 페이지네이션이 가리킨다`);
    }
  } else fillSkeletonFor(ctx, ['catalog']);
  fillSkeletonFor(ctx, ['catalog']);
}

const FILLERS = {'work-dashboard': fillDashboard, 'saas-landing': fillLanding, 'editorial-docs': fillEditorial, commerce: fillCommerce};
const fillContent = ctx => { FILLERS[ctx.intent.purpose](ctx); fillStatus(ctx); };

/** 어떤 패턴이 이 콘텐츠에 맞는가: 선호 순서. 요청한 패턴이 있으면 그것만. */
function patternOrder(intent, allowedPatterns) {
  const c = intent.content;
  if (intent.pattern) return [strip('pattern:', intent.pattern)];
  if (intent.context) {
    const domain = getDomainContext(intent.context);
    if (domain?.patterns?.length) {
      if (intent.context === 'mobile-app' && c.form !== undefined) return ['mobile-form'];
      const allowed = domain.patterns.filter(p => allowedPatterns.includes(p));
      if (intent.context === 'mobile-app' && !intent.pageType) return allowed.filter(p => p !== 'mobile-form');
      if (allowed.length) return allowed;
    }
  }
  const rows = c.table?.rows?.length ?? 0, secs = c.sections?.length ?? 0;
  if (intent.purpose === 'work-dashboard') {
    const settings = c.sections !== undefined || c.notice !== undefined
      || intent.components.some(component => ['panels', 'status'].includes(component.slot));
    const ordered = rows > TABLE_PAGE_ROWS || (rows > TABLE_TOOLBAR_ROWS && !(c.charts?.length)) ? ['erp-workspace', 'dashboard-grid'] : ['dashboard-grid', 'erp-workspace'];
    return settings ? ['admin-settings', ...ordered] : ordered;
  }
  if (intent.purpose === 'editorial-docs') return secs > 4 ? ['docs-reference', 'editorial-article'] : ['editorial-article', 'docs-reference'];
  return allowedPatterns;
}

// ---- 컴포넌트 배치 ----------------------------------------------------------------------------------------------------
/** 기반 컴포넌트가 페이지 노드로 쓰이는 type: id 끝이 2.6.0 노드 이름(card-surface 등)이다. */
export const nodeTypeOfBase = id => strip('base-component:', id);
export const baseIsPlaceable = id => Boolean(nodeSpecAt(nodeTypeOfBase(id), PAGE_CATALOG_VERSION)?.placeLike);

/** 슬롯이 이 노드를 직접 받는가, 격자로 받는가. */
function slotFit(slot, type) {
  const like = placeLikeOf(type);
  if (slot.accepts.includes(type) || slot.accepts.includes(like)) return 'direct';
  if (slot.accepts.includes('grid') && canHold('grid', type)) return 'grid';
  return null;
}

// The page renderer already replaces metric markers with the verified purpose
// renderer. Explicit content slots may host those markers inside a section.
// Never apply this fallback to implicit placement, header/chrome or overlay groups.
const sectionPurposeGroups = new Set(['card', 'form', 'info', 'media', 'table', 'work', 'mobile', 'button']);
const inlineFeedback = new Set(['purpose:feedback.error', 'purpose:feedback.warning', 'purpose:feedback.progress', 'purpose:feedback.result', 'purpose:feedback.callout', 'purpose:feedback.circular-progress', 'purpose:feedback.status-indicator']);
const bodyPurpose = (purpose, request = {}) => Boolean(purpose && purpose.parents.includes('slot:main')
  && purpose.id !== 'purpose:button.fab'
  && (sectionPurposeGroups.has(purpose.group) || (inlineFeedback.has(purpose.id) && request.variant?.form !== 'dialog')));
// These families render a self-contained local trigger/panel or content tabs,
// not a replacement page shell. Allow them only in explicitly selected body
// sections; header/footer, global navigation, FAB and arbitrary overlay
// families are deliberately excluded. Existing unslotted behavior is unchanged.
const sectionInteractionPurposes = new Set([
  'purpose:navigation.tabs', 'purpose:navigation.command-menu', 'purpose:navigation.context-menu',
  'purpose:overlay.contextual-help', 'purpose:overlay.dropdown-menu',
  'purpose:overlay.popover', 'purpose:overlay.drawer',
]);
const explicitSectionInteraction = (slot, purpose, request) => Boolean(
  request?.slot === slot?.id && purpose?.parents.includes('slot:main')
  && sectionInteractionPurposes.has(purpose.id)
);
const explicitSectionFit = (slot, purpose, request) => Boolean(slot && slot.id !== 'header' && slot.accepts.includes('section')
  && (bodyPurpose(purpose, request) || explicitSectionInteraction(slot, purpose, request)) && canHold('section', 'metric'));

// Work tools can occupy the existing supporting-layout region without replacing
// the page's chart, list or table. This is an opt-in explicit placement only.
function explicitWorkspaceFit(ctx, slot, purpose, request) {
  const supportedSlot = (ctx.patternId === 'dashboard-grid' && slot.id === 'insights')
    || (ctx.patternId === 'erp-workspace' && slot.id === 'work');
  return Boolean(supportedSlot && slot.accepts.includes('aside') && purpose
    && ['form', 'work', 'button', 'info', 'media', 'feedback'].includes(purpose.group)
    && bodyPurpose(purpose, request)
    && canHold('aside', 'section') && canHold('section', 'metric'));
}

/** Place tools in a real registered aside/section; keep existing content and the
 * slot's top-level capacity unchanged. Never add filler just to reach two children. */
function placeWorkspaceTools(ctx, slot, list) {
  const additions = list.map(it => ({$component: it.i}));
  const section = children => ({type: 'section', title: '작업 도구', children});
  if (additions.length > 12) return false;
  // Optional dashboard insights has no default content in an empty request.
  // Use the pattern's actual chart/list skeleton as the host, not fabricated cells.
  const nodes = slot.nodes.length ? slot.nodes : ctx.skeletonOf(slot.id);
  if (nodes.length > slot.max) return false;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.type === 'aside' && Array.isArray(node.children) && node.children.length === 2) {
      const side = node.children[1];
      if (side.type === 'section' && side.children.length + additions.length <= 12) {
        node.children[1] = {...side, children: [...side.children, ...additions]};
      } else if (additions.length < 12 && canHold('section', side.type) && side.type !== 'section') {
        node.children[1] = section([...additions, side]);
      } else continue;
      slot.nodes = nodes;
      slot.source = slot.source ?? 'component';
      return true;
    }
    if (node.type && canHold('aside', node.type)) {
      nodes[i] = {type: 'aside', side: 'end', size: 'wide', label: '작업 도구', children: [node, section(additions)]};
      slot.nodes = nodes;
      slot.source = slot.source ?? 'component';
      return true;
    }
  }
  return false;
}

/** 요청한 컴포넌트와 자동 승격 대상을 슬롯에 놓는다. 마커 {$component: 번호}가 격자 자식으로 들어가고 후보마다 노드로 바뀐다. */
function placeComponents(ctx, requested) {
  const items = requested.map((c, i) => ({c, i, path: `$.components[${i}]`}));
  const groups = new Map();
  let shellHeader = false;
  const pageType = templates[ctx.pattern.template].pageType;
  for (const it of items) {
    const purpose = it.c.purpose ? getPurposeFamily(it.c.purpose) : null;
    const base = purpose?.bases[0] ?? it.c.base;
    const type = nodeTypeOfBase(base);
    if (purpose && !purpose.contexts.includes('any') && !purpose.contexts.includes(pageType)) { ctx.fail('P_PAGE_COMPONENT', `${it.path}.purpose`, `${purpose.id}는 ${pageType} 페이지용이 아닙니다(어울리는 페이지 유형: ${purpose.contexts.join(', ')})`, purpose.contexts); continue; }
    if (!purpose && !baseIsPlaceable(it.c.base)) { ctx.fail('P_PAGE_COMPONENT', `${it.path}.base`, `${it.c.base}는 페이지 노드로 놓을 수 없습니다(노드 문법에 없는 컴포넌트). 놓을 수 있는 컴포넌트: ${placeableBases(ctx).join(', ')}`, placeableBases(ctx)); continue; }
    if (['shell-header', 'shell-drawer', 'shell-aside', 'shell-bottom', 'shell-action'].includes(it.c.slot)) {
      const aside = it.c.slot === 'shell-aside';
      const bottom = it.c.slot === 'shell-bottom';
      const axis = aside ? 'sidebar' : bottom ? 'dock' : 'topbar';
      const action = it.c.slot === 'shell-action';
      const expected = aside ? ['purpose:navigation.sidebar', 'purpose:navigation.collapsible-sidebar'] : [action ? 'purpose:button.fab' : bottom ? 'purpose:navigation.bottom' : it.c.slot === 'shell-header' ? 'purpose:navigation.topbar' : 'purpose:navigation.drawer'];
      if (!expected.includes(purpose?.id) || shellHeader || !ctx.pattern.shells.includes(axis) || !pageTypes[pageType].shells.includes(axis)) {
        ctx.fail('P_PAGE_SLOT', it.path + '.slot', '주 내비게이션 셸은 호환되는 목적 패밀리 하나만 지정할 수 있습니다.'); continue;
      }
      if (!action && ctx.intent.content.nav !== undefined) { ctx.fail('P_PAGE_SLOT', it.path + '.slot', '명시적 셸 메뉴와 별도 content.nav는 함께 지정할 수 없습니다.'); continue; }
      shellHeader = true;
      ctx.note(it.c.slot, purpose.id, action ? '등록된 FAB가 기본 헤더 액션을 대체합니다.' : '등록된 내비게이션이 기본 셸 메뉴를 명시적으로 대체합니다.');
      continue;
    }
    const fits = ctx.slots.filter(s => s.id !== 'header' && slotFit(s, type));
    const sectionFits = ctx.slots.filter(s => explicitSectionFit(s, purpose, it.c));
    const workspaceFits = ctx.slots.filter(s => explicitWorkspaceFit(ctx, s, purpose, it.c));
    const alternatives = [...new Set([...fits, ...sectionFits, ...workspaceFits].map(s => s.id))];
    let slot, section = false, workspace = false;
    if (it.c.slot !== undefined) {
      slot = ctx.slot(it.c.slot);
      if (!slot) { ctx.fail('P_PAGE_SLOT', `${it.path}.slot`, `패턴 ${ctx.patternId}에 슬롯 ${it.c.slot}가 없습니다`, ctx.slots.map(s => s.id)); continue; }
      // Embedded interaction is supplementary content even if its base has a
      // direct placeLike. In particular tabs must not replace required settings
      // forms with a purpose marker that contains only descriptive panels.
      if (explicitSectionInteraction(slot, purpose, it.c) && explicitSectionFit(slot, purpose, it.c)) section = true;
      else if (!slotFit(slot, type)) {
        if (explicitSectionFit(slot, purpose, it.c)) section = true;
        else if (explicitWorkspaceFit(ctx, slot, purpose, it.c)) workspace = true;
        else { ctx.fail('P_PAGE_SLOT', `${it.path}.slot`, `슬롯 ${slot.id}는 ${type}을 받지 않습니다(받는 부품: ${slot.accepts.join(', ')}). ${type}를 받는 슬롯: ${alternatives.join(', ') || '없음'}`, alternatives); continue; }
      }
    } else {
      slot = fits.at(-1);
      // A lone purpose card cannot create a legal two-cell grid. Prefer an
      // existing grid or direct host before the generic section/aside fallback.
      if (purpose && items.length === 1 && slot && slotFit(slot, type) === 'grid' && !slot.nodes.some(n => n.type === 'grid' && n.children.length < GRID_MAX)) {
        slot = fits.findLast(s => slotFit(s, type) === 'direct' && s.nodes.length < s.max || slotFit(s, type) === 'grid' && s.nodes.some(n => n.type === 'grid' && n.children.length < GRID_MAX)) ?? null;
      }
      if (!slot && sectionFits.length) { slot = sectionFits.at(-1); section = true; }
      if (!slot && workspaceFits.length) { slot = workspaceFits.at(-1); workspace = true; }
      if (!slot) { ctx.fail('P_PAGE_SLOT', `${it.path}.${purpose ? 'purpose' : 'base'}`, `패턴 ${ctx.patternId}에는 ${type}을 받는 슬롯이 없습니다`, alternatives); continue; }
    }
    // Explicit single-item requests keep the chosen slot; where it also
    // accepts a section or supporting layout, no invented second cell is needed.
    if (purpose && items.length === 1 && !section && !workspace && slotFit(slot, type) === 'grid' && !slot.nodes.some(n => n.type === 'grid' && n.children.length < GRID_MAX)) {
      if (explicitSectionFit(slot, purpose, it.c)) section = true;
      else if (explicitWorkspaceFit(ctx, slot, purpose, it.c)) workspace = true;
    }
    const fit = section ? 'section' : workspace ? 'workspace-tools' : slotFit(slot, type);
    const key = JSON.stringify([slot.id, fit]);
    if (!groups.has(key)) groups.set(key, {slotId: slot.id, fit, list: []});
    groups.get(key).list.push({...it, type});
  }
  for (const {slotId, fit, list} of groups.values()) {
    const slot = ctx.slot(slotId), marker = n => ({$component: n});
    if (fit === 'workspace-tools') {
      if (!placeWorkspaceTools(ctx, slot, list)) {
        ctx.fail('P_PAGE_SLOT', '$.components', `슬롯 ${slot.id}에 기존 콘텐츠를 유지하며 작업 도구를 배치할 수 없습니다(최대 12개 부품)`);
        continue;
      }
      ctx.note(`${slot.id}.workspace-tools`, String(list.length), `기존 콘텐츠와 작업 도구 ${list.length}개를 보조 영역에 배치`);
      continue;
    }
    if (fit === 'section') {
      // Append to the last suitable existing content section when possible.
      // Otherwise use one bounded section rather than one top-level node per item.
      const host = slot.nodes.findLast(n => n.type === 'section' && n.children.length + list.length <= 12);
      if (host) {
        host.children.push(...list.map(it => marker(it.i)));
      } else {
        if (slot.nodes.length + 1 > slot.max || list.length > 12) {
          ctx.fail('P_PAGE_SLOT', '$.components', `슬롯 ${slot.id}의 섹션 용량을 넘습니다(최대 12개 부품, 슬롯 최대 ${slot.max}개)`);
          continue;
        }
        slot.nodes.push({type: 'section', title: '추가 구성 요소', children: list.map(it => marker(it.i))});
      }
      slot.source = slot.source ?? 'component';
      ctx.note(`${slot.id}.purpose-section`, String(list.length), `명시적으로 요청한 목적 컴포넌트 ${list.length}개를 본문 섹션에 배치`);
      continue;
    }
    const lists = list.map(it => marker(it.i));
    if (fit === 'direct') {
      if (slot.nodes.length + lists.length > slot.max) { ctx.fail('P_PAGE_SLOT', `$.components`, `슬롯 ${slot.id}는 노드 ${slot.max}개까지입니다(${slot.nodes.length + lists.length}개)`, []); continue; }
      slot.nodes.push(...lists); slot.source = slot.source ?? 'component'; continue;
    }
    // 격자로 받는다: 슬롯에 이미 격자가 있으면 칸을 더하고, 없으면 새 격자를 만든다(격자는 2칸 이상).
    const host = slot.nodes.find(n => n.type === 'grid' && list.every(it => canHold('grid', it.type)) && n.children.length + lists.length <= GRID_MAX);
    if (host) {
      if (host.children.length + lists.length > GRID_MAX) { ctx.fail('P_PAGE_OVERFLOW', '$.components', `슬롯 ${slot.id}의 격자는 ${GRID_MAX}칸까지입니다(${host.children.length + lists.length}칸)`); continue; }
      host.children.push(...lists); host.columns = columnsFor(host.children.length);
      ctx.note(`${slot.id}.columns`, host.columns, `컴포넌트 ${lists.length}개를 ${slot.id}의 격자에 합쳐 ${host.children.length}칸 → ${COLUMN_COUNT[host.columns]}열`);
    } else if (lists.length >= 2) {
      if (lists.length > GRID_MAX) { ctx.fail('P_PAGE_OVERFLOW', '$.components', `슬롯 ${slot.id}의 격자는 ${GRID_MAX}칸까지입니다(${lists.length}칸)`); continue; }
      if (slot.nodes.length + 1 > slot.max) { ctx.fail('P_PAGE_SLOT', '$.components', `슬롯 ${slot.id}는 노드 ${slot.max}개까지입니다`, []); continue; }
      const columns = columnsFor(lists.length);
      slot.nodes.push({type: 'grid', columns, children: lists}); slot.source = slot.source ?? 'component';
      ctx.note(`${slot.id}.columns`, columns, `컴포넌트 ${lists.length}개 → ${COLUMN_COUNT[columns]}열 격자`);
    } else {
      const other = ctx.slots.find(s => s.nodes.some(n => n.type === 'grid' && canHold('grid', list[0].type) && n.children.length < GRID_MAX));
      ctx.fail('P_PAGE_SLOT', `$.components[${list[0].i}]`, `슬롯 ${slot.id}는 격자로만 ${list[0].type}을 받고 격자는 2칸 이상이어야 합니다. 컴포넌트를 둘 이상 주거나${other ? `, 격자가 이미 있는 슬롯(${other.id})을 slot으로 지정하세요` : ', 격자를 만들 다른 콘텐츠와 함께 주세요'}`, other ? [other.id] : []);
    }
  }
}
const placeableBases = ctx => [...new Set(ctx.env.registry.kind('base-component').list().map(b => b.id).filter(baseIsPlaceable))];

// ---------------------------------------------------------------------------------------------------------------------
// 계획

/**
 * 계획 작성: {plan, diagnostics}. plan.slots의 노드는 구형 노드 문법이고, 격자 자식에 컴포넌트 마커({$component: 번호})가 들어 있다.
 * plan.components: 요청 컴포넌트(번호 = 요청 순서)와 자동 승격 후보(번호가 그 뒤). 자동 승격은 패밀리가 있을 때만 후보마다 card-surface로 바뀐다.
 */
export function planPage(intent, env) {
  const purpose = PURPOSES[intent.purpose], diagnostics = [], decisions = [];
  const attempts = [];
  const allowedPatterns = pagePatternsFor(intent.purpose, intent.context);
  const orderedPatterns = patternOrder(intent, allowedPatterns);
  if (intent.pattern) {
    const requestedPattern = strip('pattern:', intent.pattern);
    if (!Object.hasOwn(PATTERNS, requestedPattern) || !allowedPatterns.includes(requestedPattern)) {
      diagnostics.push(diag('P_PAGE_PATTERN', '$.pattern', `${intent.purpose} 목적은 패턴 ${requestedPattern}을 쓰지 않습니다`, {alternatives: allowedPatterns}));
      return {plan: null, diagnostics, decisions};
    }
  }
  const matchingPatterns = intent.pageType
    ? orderedPatterns.filter(id => templates[PATTERNS[id]?.template]?.pageType === intent.pageType)
    : orderedPatterns;
  if (!matchingPatterns.length && intent.pageType) {
    const alternatives = [...new Set(orderedPatterns.map(id => templates[PATTERNS[id]?.template]?.pageType).filter(Boolean))];
    const domain = intent.context ? getDomainContext(intent.context) : null;
    diagnostics.push(diag(
      'P_PAGE_TYPE_UNAVAILABLE',
      '$.context',
      `${intent.purpose} 목적${domain ? `과 ${domain.id} 도메인` : ''}에 '${intent.pageType}' 페이지 유형을 만드는 등록 패턴이 없습니다. 가능한 페이지 유형: ${alternatives.join('·') || '없음'}. docs-reference는 현재 editorial-docs 목적에 연결되어 있습니다.`,
      {
        alternatives,
        hint: `현재 가능한 유형을 고르거나, '${intent.pageType}' 조립을 위해 이 목적과 도메인에 맞는 패턴을 등록하세요.`,
      },
    ));
    return {plan: null, diagnostics, decisions};
  }
  for (const patternId of matchingPatterns) {
    const pattern = PATTERNS[patternId], tpl = templates[pattern.template];
    const sc = intent.styleContext ? env.registry.get(intent.styleContext) : null;
    const themeId = (sc?.reuses ?? []).map(r => /^theme:(.+)$/.exec(r)?.[1]).find(t => t && themes[t]) ?? tpl.theme;
    const bp = createBlueprint(pattern.template, themeId);
    const ctx = makeCtx(intent, patternId, bp.tree.children, env);
    fillContent(ctx);
    const req = intent.components.map((c, i) => ({...c, requestIndex: i}));
    const autoStart = req.length;
    placeComponents(ctx, req);
    // A content-compatible candidate may still violate an explicitly requested
    // shell or width. Count these as candidate failures before selecting it,
    // so automatic planning can try another registered pattern.
    const candidatePageType = pageTypes[tpl.pageType];
    const candidateAxes = {
      shell: pattern.shells.filter(value => candidatePageType.shells.includes(value)),
      width: pattern.widths.filter(value => !candidatePageType.widths || candidatePageType.widths.includes(value)),
    };
    for (const [axis, allowed] of Object.entries(candidateAxes)) {
      if (intent[axis] && !allowed.includes(intent[axis])) {
        ctx.fail('P_ATTR_AXIS', '$.' + axis, `${patternId} 패턴은 ${axis}=${intent[axis]}를 허용하지 않습니다(허용: ${allowed.join('·')})`, allowed);
      }
    }
    attempts.push({patternId, pattern, tpl, themeId, bp, ctx, autoStart, failures: ctx.diagnostics.length + ctx.unplaced.length});
    if (!ctx.diagnostics.length && !ctx.unplaced.length) break;
  }
  const best = attempts.reduce((a, b) => (b.failures < a.failures ? b : a));
  const {ctx, patternId, pattern, tpl, themeId, bp} = best;
  // 어느 패턴도 다 놓지 못하면 패턴마다의 이유를 모두 낸다(한 패턴의 이유만 보이면 다른 패턴으로 바꿔 보라는 안내가 사라진다).
  if (best.failures > 0 && attempts.length > 1) {
    for (const a of attempts) {
      diagnostics.push(...a.ctx.diagnostics.map(d => ({...d, pattern: a.patternId, message: d.message.startsWith(`${a.patternId} 패턴은 `) ? d.message : `[${a.patternId}] ${d.message}`})));
      for (const u of a.ctx.unplaced) diagnostics.push(diag('P_PAGE_SLOT', u.what, `[${a.patternId}] ${u.reason}`, {pattern: a.patternId, alternatives: u.alternatives ?? []}));
    }
    return {plan: null, diagnostics, decisions};
  }
  if (attempts.length > 1) decisions.push({slot: 'layout.pattern', id: patternId, source: 'content', reason: attempts.map(a => `${a.patternId}: ${a.failures ? `놓지 못한 것 ${a.failures}건` : '모두 놓음'}`).join(' / ')});
  else decisions.push({slot: 'layout.pattern', id: patternId, source: intent.pattern ? 'intent' : 'content', reason: `${purpose.label}의 ${pattern.label} 패턴`});
  diagnostics.push(...ctx.diagnostics);
  for (const u of ctx.unplaced) diagnostics.push(diag('P_PAGE_SLOT', u.what, u.reason, {alternatives: u.alternatives ?? []}));
  if (diagnostics.length) return {plan: null, diagnostics, decisions};

  // ---- 페이지 축: 요청 > 콘텐츠 > 스타일 맥락(테마) 기본값 > 패턴 기본값 ----
  const pageType = pageTypes[tpl.pageType], theme = themes[themeId];
  const shells = pattern.shells.filter(s => pageType.shells.includes(s)), widths = pattern.widths.filter(w => !pageType.widths || pageType.widths.includes(w));
  const axesOut = {}, sources = {};
  const choose = (axis, allowed, requested, fallbacks) => {
    if (requested) { if (!allowed.includes(requested)) diagnostics.push(diag('P_ATTR_AXIS', `$.${axis}`, `${patternId} 패턴은 ${axis}=${requested}를 허용하지 않습니다(허용: ${allowed.join('·')})`, {alternatives: allowed})); axesOut[axis] = requested; sources[axis] = 'intent'; return; }
    for (const [value, source] of fallbacks) if (value && allowed.includes(value)) { axesOut[axis] = value; sources[axis] = source; return; }
    axesOut[axis] = allowed[0]; sources[axis] = 'pattern';
  };
  // 스타일 맥락의 축 선호(axisPreferences.shell·width·density, 앞 값이 우선)를 먼저 읽고, 없으면 원본 테마의 기본값을 읽는다.
  const sc = intent.styleContext ? env.registry.get(intent.styleContext) : null;
  const domainCtx = intent.context ? getDomainContext(intent.context) : null;
  const prefs = axis => (sc?.axisPreferences?.[axis] ?? []).map(v => [v, 'style-context']);
  const shellPlacement = intent.components.find(c => ['shell-header', 'shell-drawer', 'shell-aside', 'shell-bottom', 'shell-action'].includes(c.slot));
  const requiredShell = shellPlacement ? (shellPlacement.slot === 'shell-aside' ? 'sidebar' : shellPlacement.slot === 'shell-bottom' ? 'dock' : 'topbar') : null;
  choose('shell', shells, intent.shell, [...(requiredShell ? [[requiredShell, 'content']] : []), ...prefs('shell'), [theme.defaults.shell, 'style-context']]);
  choose('width', widths, intent.width, [...prefs('width'), [theme.defaults.width, 'style-context']]);
  const dense = (c => (c.kpis?.length ?? 0) >= 7 || (c.table?.rows?.length ?? 0) > TABLE_TOOLBAR_ROWS)(intent.content);
  choose('density', axes.density, intent.density, [
    [intent.purpose === 'work-dashboard' && dense ? 'compact' : null, 'content'],
    ...(domainCtx?.defaultDensity ? [[domainCtx.defaultDensity, 'domain-context']] : []),
    ...prefs('density'),
    [theme.defaults.density, 'style-context'],
    [purpose.density, 'purpose']
  ]);
  axesOut.mode = intent.mode; sources.mode = intent.mode === 'light' && !intent.styleContext ? 'default' : 'intent';
  for (const a of ['scale', 'backdrop', 'ornament', 'footer', 'icon', 'weight', 'control']) { axesOut[a] = theme.defaults[a]; sources[a] = 'style-context'; }
  if (diagnostics.length) return {plan: null, diagnostics, decisions};
  const fixes = resolveAxisConflicts({axesOut, sources, allowed: {shell: shells, width: widths, density: axes.density}, intent, env, context: tpl.pageType});
  if (fixes.errors.length) return {plan: null, diagnostics: fixes.errors, decisions};
  if (requiredShell && axesOut.shell !== requiredShell) return {plan: null, diagnostics: [diag('P_PAGE_SLOT', '$.shell', shellPlacement.slot + '는 ' + requiredShell + ' 셸을 필요로 합니다.')], decisions};
  if (domainCtx) decisions.push({slot: 'context.domain', id: domainCtx.id, source: 'intent', reason: `도메인 맥락 ${domainCtx.label} 적용: 기본 패턴 ${domainCtx.patterns[0]}, 기본 밀도 ${domainCtx.defaultDensity}`});
  for (const a of ['shell', 'width', 'density']) decisions.push({slot: `layout.${a}`, id: axesOut[a], source: sources[a], reason: fixes.notes[a] ?? axisReason(a, axesOut[a], sources[a], intent, theme)});
  for (const a of Object.keys(fixes.notes)) if (!['shell', 'width', 'density'].includes(a)) decisions.push({slot: `layout.${a}`, id: axesOut[a], source: sources[a], reason: fixes.notes[a]});
  for (const l of ctx.layout) decisions.push({slot: `layout.${l.rule}`, id: String(l.value), source: 'content', reason: l.reason});

  // 컴포넌트 목록: 요청 컴포넌트(번호 = 요청 순서)와 그 뒤의 자동 승격 후보
  const components = [...intent.components.map((c, i) => ({...c, auto: false, requestIndex: i})), ...ctx.auto.map(a => ({...a, auto: true}))];
  const slots = ctx.slots.map(s => ({id: s.id, source: s.source ?? 'empty', reasons: s.reasons, nodes: s.nodes}));
  return {plan: {purpose: intent.purpose, ...(intent.context ? {domainContext: intent.context} : {}), pattern: patternId, template: pattern.template, pageType: tpl.pageType, context: intent.pageType ?? intent.context ?? tpl.pageType, theme: themeId, navLimit: Math.min(navLimits[axesOut.shell] ?? 6, sc?.layout?.navLimit ?? Infinity), blueprint: bp, states: ctx.states, axes: axesOut, axisSources: sources, slots, components, layout: ctx.layout, shells, widths}, diagnostics, decisions};
}

const ruleIdOf = reason => /^(X\d\d):/.exec(reason)?.[1] ?? null;
const parseAxisId = id => { const m = /^axis-value:([a-z]+)\.(.+)$/.exec(id); return m ? [m[1], m[2]] : null; };
/** 요구한 축은 바꾸지 않는다. 요구하지 않은 축이 금지 조합(X01 등)에 걸리면 같은 규칙의 대안 값으로 옮기고 이유를 남긴다. 둘 다 요구한 값이면 설명과 함께 거부한다. */
function resolveAxisConflicts({axesOut, sources, allowed, intent, env, context}) {
  const errors = [], notes = {};
  const idsOf = () => [...(intent.styleContext ? [intent.styleContext] : []), ...pageAxisIds({axes: axesOut})];
  const ctx = () => ({context, mode: axesOut.mode, density: axesOut.density});
  const canChange = axis => axis !== 'mode' && sources[axis] !== 'intent';
  const pool = axis => allowed[axis] ?? axes[axis];
  for (let round = 0; round < 6; round++) {
    const ev = env.graph.evaluate(idsOf(), ctx());
    const v = ev.violations.find(x => x.code === 'P_REL_FORBIDS');
    if (!v) break;
    const involved = [v.from, v.to].map(parseAxisId).filter(Boolean);
    const rule = ruleIdOf(v.reason), ban = axisBans.find(b => b.id === rule);
    const order = [...(ban ? Object.keys(ban.fix) : []), ...involved.map(([a]) => a)].filter((a, i, all) => canChange(a) && all.indexOf(a) === i);
    let moved = false;
    for (const axis of order) {
      const current = axesOut[axis];
      const trials = [...(ban?.fix[axis] ? [ban.fix[axis]] : []), ...pool(axis)].filter((x, i, all) => x !== current && pool(axis).includes(x) && all.indexOf(x) === i);
      const ok = trials.find(value => { const before = axesOut[axis]; axesOut[axis] = value; const clean = !env.graph.evaluate(idsOf(), ctx()).violations.some(y => y.code === 'P_REL_FORBIDS' && y.reason === v.reason); axesOut[axis] = before; return clean; });
      if (ok === undefined) continue;
      axesOut[axis] = ok; sources[axis] = rule ?? 'relation'; notes[axis] = `${v.reason} → ${axis}을 ${current}에서 ${ok}로 바꾼다(요구하지 않은 값이라 규칙이 허용하는 대안으로 정한다)`; moved = true; break;
    }
    if (!moved) { errors.push(diag('P_REL_FORBIDS', '$selection', `${v.from} × ${v.to}: ${v.reason} (요구한 값끼리의 충돌이라 다른 값으로 바꾸지 않는다)`, {rule, alternatives: order.length ? [] : involved.map(([a, x]) => `${a}≠${x}`)})); break; }
  }
  return {errors, notes};
}

function axisReason(axis, value, source, intent, theme) {
  if (source === 'intent') return `요청한 ${axis}=${value}`;
  if (source === 'content') return `콘텐츠 양이 많아 ${axis}=${value}로 촘촘하게 놓는다`;
  if (source === 'style-context') return `스타일 맥락(테마 ${theme.id})의 기본 ${axis}=${value}`;
  if (source === 'purpose') return `${PURPOSES[intent.purpose].label}의 기본 ${axis}=${value}`;
  return `패턴의 기본 ${axis}=${value}`;
}

/** 페이지 축 id 목록(관계 평가용). */
export const pageAxisIds = plan => axisIds({shell: plan.axes.shell, width: plan.axes.width, density: plan.axes.density, mode: plan.axes.mode, scale: plan.axes.scale, backdrop: plan.axes.backdrop, ornament: plan.axes.ornament, footer: plan.axes.footer, icon: plan.axes.icon});
export const navLimit = shell => navLimits[shell];
