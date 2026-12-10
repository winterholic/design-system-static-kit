// A registry may grow beyond the Core service's page limit. Never hand the UI a silently truncated choice list.
/** @param {(query: {kind: string; limit: number; cursor?: string}) => {ok: boolean; value?: {items: any[]; nextCursor: string | null}}} listPage @param {string} kind @returns {any[]} */
export function listAllMaterials(listPage, kind) {
  const items = [];
  let cursor;
  do {
    const result = listPage({kind, limit: 200, ...(cursor ? {cursor} : {})});
    if (!result?.ok || !Array.isArray(result.value?.items)) return [];
    items.push(...result.value.items);
    cursor = result.value.nextCursor;
  } while (cursor);
  return items;
}

/**
 * Core assembleDesign 의 `pattern` 은 페이지 패턴 id(접두 없음 또는 `pattern:`)만 받는다. layout 재료 중 `reuses` 에 `pattern:*` 가 있는 것만
 * 그 패턴으로 조립된다. 레지스트리와 같은 값이어야 하므로 tests/platform-material-selection.test.mjs 가 이 표를 레지스트리와 대조한다.
 * @type {Readonly<Record<string, string>>}
 */
export const LAYOUT_PAGE_PATTERN = Object.freeze({
  'dashboard-grid': 'dashboard-grid', 'documentation-layout': 'docs-reference', 'editorial-layout': 'editorial-article',
  'commerce-grid': 'commerce-listing', 'product-detail-layout': 'commerce-detail', 'settings-layout': 'admin-settings',
});
/** @param {string} layoutId 짧은 layout 재료 id. 페이지 패턴이 없는 layout 은 id 를 그대로 돌려 Core 가 거부 이유를 말하게 한다. */
export const patternOfLayout = layoutId => LAYOUT_PAGE_PATTERN[layoutId] ?? layoutId;

/** Explicit single-component destinations. These are trial locations, not compatibility verdicts.
 * Core assembleDesign remains the authority for the selected family, pattern and slot. */
export const PURPOSE_PLACEMENTS = Object.freeze([
  {purpose: 'saas-landing', layout: 'marketing-landing', slot: 'sections', label: 'SaaS 랜딩 · 본문 구역'},
  {purpose: 'saas-landing', layout: 'marketing-landing', slot: 'shell-header', label: 'SaaS 랜딩 · 상단 메뉴', familyId: 'purpose:navigation.topbar', shell: 'topbar'},
  {purpose: 'saas-landing', layout: 'marketing-landing', slot: 'shell-drawer', label: 'SaaS 랜딩 · 내비게이션 드로어', familyId: 'purpose:navigation.drawer', shell: 'topbar'},
  {purpose: 'work-dashboard', layout: 'dashboard-grid', slot: 'shell-aside', label: '업무 대시보드 · 사이드바', familyId: 'purpose:navigation.sidebar', shell: 'sidebar'},
  {purpose: 'work-dashboard', layout: 'dashboard-grid', slot: 'shell-action', label: '업무 대시보드 · 플로팅 액션', familyId: 'purpose:button.fab', shell: 'topbar'},
  {purpose: 'work-dashboard', layout: 'dashboard-grid', slot: 'kpis', label: '업무 대시보드 · KPI'},
  {purpose: 'work-dashboard', layout: 'dashboard-grid', slot: 'insights', label: '업무 대시보드 · 인사이트'},
  {purpose: 'work-dashboard', layout: 'dashboard-grid', slot: 'detail', label: '업무 대시보드 · 상세'},
  {purpose: 'work-dashboard', layout: 'erp-workspace', slot: 'work', label: 'ERP · 작업 영역'},
  {purpose: 'work-dashboard', layout: 'admin-settings', slot: 'shell-aside', label: '관리자 설정 · 접이식 사이드바', familyId: 'purpose:navigation.collapsible-sidebar', shell: 'sidebar'},
  {purpose: 'work-dashboard', layout: 'admin-settings', slot: 'panels', label: '관리자 설정 · 패널'},
  {purpose: 'editorial-docs', layout: 'editorial-article', slot: 'body', label: '에디토리얼 · 본문'},
  {purpose: 'editorial-docs', layout: 'docs-reference', slot: 'body', label: '문서 · 본문'},
  {purpose: 'commerce', layout: 'commerce-listing', slot: 'catalog', label: '커머스 · 상품 목록'},
  {purpose: 'commerce', layout: 'commerce-detail', slot: 'info', label: '커머스 · 상품 정보'},
  {purpose: 'work-dashboard', domainContext: 'mobile-app', layout: 'mobile-navigation', slot: 'shell-bottom', label: '모바일 앱 · 하단 내비게이션', familyId: 'purpose:navigation.bottom', shell: 'dock'},
  {purpose: 'work-dashboard', domainContext: 'mobile-app', layout: 'mobile-navigation', slot: 'items', label: '모바일 앱 · 목록'},
  {purpose: 'work-dashboard', domainContext: 'mobile-app', layout: 'mobile-navigation', slot: 'action', label: '모바일 앱 · 주요 동작'},
  {purpose: 'work-dashboard', domainContext: 'mobile-app', layout: 'mobile-navigation', slot: 'filter', label: '모바일 앱 · 필터'},
  {purpose: 'work-dashboard', domainContext: 'mobile-app', layout: 'mobile-form', slot: 'form', label: '모바일 앱 · 인증 폼'},
  {purpose: 'work-dashboard', domainContext: 'mobile-app', layout: 'mobile-form', slot: 'help', label: '모바일 앱 · 도움말'},
].map(item => Object.freeze({...item, id: [item.purpose, item.layout, item.slot].join(':')})));

export const purposePlacementOf = id => PURPOSE_PLACEMENTS.find(item => item.id === id);


/** User-requested deterministic discovery; distinct from legacy three-instance automatic placement. */
export const SINGLE_AUTO_PLACEMENT = 'single-auto';

// Page types are the actual template page types, not the broad Studio purpose labels.
// Keep this projection in sync with the Core profile/template catalog.
const PLACEMENT_CONTEXT = Object.freeze({
  'marketing-landing': 'landing', 'dashboard-grid': 'dashboard',
  'erp-workspace': 'listing', 'admin-settings': 'settings',
  'editorial-article': 'article', 'docs-reference': 'docs',
  'commerce-listing': 'commerce', 'commerce-detail': 'commerce',
  'mobile-navigation': 'listing', 'mobile-form': 'auth',
});
const PREFERRED_SLOTS = Object.freeze({
  navigation: ['panels', 'sections', 'body', 'info'],
  overlay: ['sections', 'panels', 'body', 'info'],
  table: ['detail', 'work', 'panels', 'body', 'info', 'sections'],
  form: ['panels', 'insights', 'sections', 'body', 'info', 'work', 'detail'],
  work: ['insights', 'detail', 'work', 'panels', 'kpis'],
  card: ['kpis', 'catalog', 'sections', 'insights', 'body', 'info'],
  mobile: ['items', 'action', 'form', 'help', 'insights', 'body', 'info'],
});

/** @param {{id?: string, group: string, contexts: string[]}} family */
export function singlePlacementCandidates(family) {
  const preference = Object.hasOwn(PREFERRED_SLOTS, family.group) ? PREFERRED_SLOTS[family.group] : [];
  const rank = slot => {
    const index = preference.indexOf(slot);
    return index < 0 ? preference.length : index;
  };
  return PURPOSE_PLACEMENTS
    .filter(item => (!item.familyId || item.familyId === family.id) && (family.contexts.includes('any') || family.contexts.includes(PLACEMENT_CONTEXT[item.layout])))
    .sort((a, b) => (family.group === 'mobile' ? Number(b.domainContext === 'mobile-app') - Number(a.domainContext === 'mobile-app') : 0) || rank(a.slot) - rank(b.slot));
}

/** ADR 0011 chart presets belong to the public material catalog, not the
 * ADR 0012 platform registry. Never use one as a fallback for arbitrary kinds. */
export function materialReadService(kind) {
  return kind === 'chart-preset' ? {list: 'listMaterials', detail: 'getMaterial'} : {list: 'listPlatformMaterials', detail: 'getPlatformMaterial'};
}
