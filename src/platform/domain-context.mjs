/**
 * 제품 도메인 맥락(Product Domain Context) 공통 계약.
 * REQUEST §10.3 및 ADR 0012에 정의된 16개 맥락과 기존 purpose·pageType·styleContext·profile의 관계를 한곳에서 규정한다.
 *
 * 의미 구분:
 * - purpose (페이지 목적, 4종): saas-landing, work-dashboard, editorial-docs, commerce. 슬롯 조립 시 사용 가능한 레이아웃 패턴 집합을 규정.
 * - domainContext (제품 도메인 맥락, 16종): 비즈니스 도메인(ERP, SaaS, Docs, Commerce, Finance 등).
 *   선택 시 추천 순위, 기본 패턴, 밀도, 타이포, 테마, 서브토큰 세트에 실효(x-effect: output)를 줌.
 * - pageType (페이지 유형): 개별 템플릿/패턴이 구현하는 UI 골격(dashboard, workspace, listing, landing, docs, article 등).
 * - styleContext (스타일 맥락): 시각적 무드와 축 선호(shell, width, density) 및 축 금지(forbid)를 가진 등록 재료.
 * - profile (2.6.0 프로파일): 2.6.0 하위 호환 검증 제약(x-effect: validation). 출력(HTML/CSS)에는 직접 영향 없음.
 */

import {pageTypeIds} from '../catalog/pagetypes.mjs';

const deepFreeze = v => {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.values(v).forEach(deepFreeze);
    Object.freeze(v);
  }
  return v;
};

export const DOMAIN_CONTEXTS = deepFreeze({
  'saas-landing': {
    id: 'saas-landing',
    label: 'SaaS 랜딩',
    purpose: 'saas-landing',
    pageTypes: ['landing', 'pricing'],
    patterns: ['marketing-landing'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'spacious'],
    preferredThemes: ['trust', 'devtool', 'aurora', 'solar', 'neon'],
    preferredTypeSystems: ['type-system:mkt-launch', 'type-system:mkt-brand', 'type-system:mkt-atelier'],
    preferredSubtokenSets: ['subtoken-set:tinted', 'subtoken-set:standard'],
    preferredFamilies: ['family:soft', 'family:bold', 'family:quiet'],
    status: 'implemented',
    deficiencies: null,
  },
  marketing: {
    id: 'marketing',
    label: '마케팅',
    purpose: 'saas-landing',
    pageTypes: ['landing', 'pricing', 'portfolio'],
    patterns: ['marketing-landing'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'spacious'],
    preferredThemes: ['aurora', 'solar', 'neon', 'trust'],
    preferredTypeSystems: ['type-system:mkt-brand', 'type-system:mkt-expressive', 'type-system:mkt-launch'],
    preferredSubtokenSets: ['subtoken-set:tinted', 'subtoken-set:standard'],
    preferredFamilies: ['family:bold', 'family:soft'],
    status: 'partial',
    deficiencies: '마케팅 캠페인 전용 hero 변형(비디오·이벤트 카운트다운) 및 멀티 티어 프로모션 배너 패턴 부재',
  },
  erp: {
    id: 'erp',
    label: 'ERP 업무 화면',
    purpose: 'work-dashboard',
    pageTypes: ['workspace', 'dashboard', 'listing', 'data', 'settings'],
    patterns: ['erp-workspace', 'dashboard-grid'],
    defaultDensity: 'compact',
    allowedDensities: ['compact', 'comfortable'],
    preferredThemes: ['ledger', 'workspace', 'enterprise', 'console', 'precision', 'insight'],
    preferredTypeSystems: ['type-system:tech-erp', 'type-system:work-enterprise-formal', 'type-system:work-console'],
    preferredSubtokenSets: ['subtoken-set:data-dense', 'subtoken-set:standard'],
    preferredFamilies: ['family:editorial', 'family:bold', 'family:tonal-layered', 'family:elevated-material'],
    status: 'implemented',
    deficiencies: null,
  },
  crm: {
    id: 'crm',
    label: 'CRM 고객 관리',
    purpose: 'work-dashboard',
    pageTypes: ['dashboard', 'listing', 'data', 'settings'],
    patterns: ['dashboard-grid', 'erp-workspace'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'compact'],
    preferredThemes: ['enterprise', 'workspace', 'insight'],
    preferredTypeSystems: ['type-system:work-insight', 'type-system:work-product-neutral'],
    preferredSubtokenSets: ['subtoken-set:standard', 'subtoken-set:tinted'],
    preferredFamilies: ['family:bold', 'family:soft'],
    status: 'partial',
    deficiencies: '고객 360 파이프라인(리드 단계·상호작용 타임라인 피드) 전용 패턴 부재(dashboard-grid로 대체)',
  },
  pms: {
    id: 'pms',
    label: 'PMS 프로젝트 관리',
    purpose: 'work-dashboard',
    pageTypes: ['dashboard', 'workspace', 'data'],
    patterns: ['erp-workspace', 'dashboard-grid'],
    defaultDensity: 'compact',
    allowedDensities: ['compact', 'comfortable'],
    preferredThemes: ['workspace', 'console', 'devtool'],
    preferredTypeSystems: ['type-system:work-console', 'type-system:tech-erp'],
    preferredSubtokenSets: ['subtoken-set:data-dense', 'subtoken-set:standard'],
    preferredFamilies: ['family:editorial', 'family:bold'],
    status: 'partial',
    deficiencies: 'WBS 간트 차트 및 다중 레인 칸반 전용 레이아웃 템플릿 부재',
  },
  admin: {
    id: 'admin',
    label: '관리자 콘솔',
    purpose: 'work-dashboard',
    pageTypes: ['dashboard', 'settings', 'workspace', 'listing'],
    patterns: ['admin-settings', 'dashboard-grid', 'erp-workspace'],
    defaultDensity: 'compact',
    allowedDensities: ['compact', 'comfortable'],
    preferredThemes: ['console', 'devtool', 'workspace'],
    preferredTypeSystems: ['type-system:work-dev-console', 'type-system:work-console'],
    preferredSubtokenSets: ['subtoken-set:standard', 'subtoken-set:data-dense'],
    preferredFamilies: ['family:bold', 'family:editorial'],
    status: 'partial',
    deficiencies: '2.7.0 assemblePage 슬롯에 admin-settings 템플릿 직결 미지원(dashboard-grid/erp-workspace로 우회)',
  },
  finance: {
    id: 'finance',
    label: '금융 대시보드',
    purpose: 'work-dashboard',
    pageTypes: ['dashboard', 'data', 'listing', 'settings'],
    patterns: ['dashboard-grid', 'erp-workspace'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'compact'],
    preferredThemes: ['bank', 'trust', 'ledger', 'enterprise', 'workspace'],
    preferredTypeSystems: ['type-system:work-finance-banking', 'type-system:work-finance-numeric', 'type-system:doc-finance-report'],
    preferredSubtokenSets: ['subtoken-set:standard', 'subtoken-set:tinted'],
    preferredFamilies: ['family:bold', 'family:quiet'],
    status: 'implemented',
    deficiencies: null,
  },
  analytics: {
    id: 'analytics',
    label: '데이터 분석',
    purpose: 'work-dashboard',
    pageTypes: ['dashboard', 'data'],
    patterns: ['dashboard-grid'],
    defaultDensity: 'compact',
    allowedDensities: ['compact', 'comfortable'],
    preferredThemes: ['insight', 'precision', 'console'],
    preferredTypeSystems: ['type-system:work-insight', 'type-system:work-finance-numeric'],
    preferredSubtokenSets: ['subtoken-set:data-dense', 'subtoken-set:standard'],
    preferredFamilies: ['family:bold', 'family:tonal-layered'],
    status: 'partial',
    deficiencies: '다차원 피벗 테이블 및 대화형 드릴다운 차트 캔버스 템플릿 부재',
  },
  commerce: {
    id: 'commerce',
    label: '커머스',
    purpose: 'commerce',
    pageTypes: ['commerce', 'listing', 'detail', 'checkout'],
    patterns: ['commerce-listing', 'commerce-detail', 'commerce-checkout'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'spacious'],
    preferredThemes: ['commerce', 'realty', 'stay', 'garden', 'cafe'],
    preferredTypeSystems: ['type-system:shop-catalog', 'type-system:shop-boutique', 'type-system:shop-luxury', 'type-system:shop-promo'],
    preferredSubtokenSets: ['subtoken-set:commerce-vivid', 'subtoken-set:commerce-luxury', 'subtoken-set:standard'],
    preferredFamilies: ['family:bold', 'family:soft', 'family:quiet'],
    status: 'implemented',
    deficiencies: null,
  },
  editorial: {
    id: 'editorial',
    label: '에디토리얼',
    purpose: 'editorial-docs',
    pageTypes: ['article', 'blog', 'portfolio'],
    patterns: ['editorial-article'],
    defaultDensity: 'spacious',
    allowedDensities: ['spacious', 'comfortable'],
    preferredThemes: ['editorial', 'paper', 'journal', 'academic'],
    preferredTypeSystems: ['type-system:doc-essay', 'type-system:doc-magazine', 'type-system:doc-modern'],
    preferredSubtokenSets: ['subtoken-set:standard', 'subtoken-set:tinted'],
    preferredFamilies: ['family:editorial', 'family:quiet'],
    status: 'implemented',
    deficiencies: null,
  },
  docs: {
    id: 'docs',
    label: '문서·레퍼런스',
    purpose: 'editorial-docs',
    pageTypes: ['docs', 'article'],
    patterns: ['docs-reference'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'compact'],
    preferredThemes: ['manual', 'devtool', 'civic'],
    preferredTypeSystems: ['type-system:doc-dev-docs', 'type-system:doc-handbook'],
    preferredSubtokenSets: ['subtoken-set:standard', 'subtoken-set:tinted'],
    preferredFamilies: ['family:editorial', 'family:quiet'],
    status: 'implemented',
    deficiencies: null,
  },
  devtool: {
    id: 'devtool',
    label: '개발자 도구',
    purpose: 'work-dashboard',
    pageTypes: ['dashboard', 'data', 'settings', 'docs'],
    patterns: ['dashboard-grid', 'erp-workspace'],
    defaultDensity: 'compact',
    allowedDensities: ['compact', 'comfortable'],
    preferredThemes: ['devtool', 'console', 'neon'],
    preferredTypeSystems: ['type-system:work-dev-console', 'type-system:work-dev-monitor', 'type-system:work-dev-product'],
    preferredSubtokenSets: ['subtoken-set:data-dense', 'subtoken-set:high-contrast'],
    preferredFamilies: ['family:bold', 'family:editorial'],
    status: 'partial',
    deficiencies: '분할 콘솔 터미널 및 가상화 로그 뷰어 레이아웃 템플릿 부재',
  },
  'mobile-app': {
    id: 'mobile-app',
    label: '모바일 앱',
    purpose: 'work-dashboard',
    pageTypes: ['listing', 'settings', 'auth', 'form'],
    patterns: ['mobile-navigation', 'mobile-form', 'dashboard-grid'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'spacious'],
    preferredThemes: ['clarity', 'pocket'],
    preferredTypeSystems: ['type-system:mobile-app', 'type-system:mobile-friendly', 'type-system:mobile-feed'],
    preferredSubtokenSets: ['subtoken-set:standard', 'subtoken-set:soft-pastel'],
    preferredFamilies: ['family:soft', 'family:bold'],
    status: 'partial',
    deficiencies: '모바일 전용 레이아웃 템플릿(mobile-navigation·mobile-form) 직결 미지원(work-dashboard의 dashboard-grid로 우회)',
  },
  social: {
    id: 'social',
    label: '소셜·커뮤니티',
    purpose: 'editorial-docs',
    pageTypes: ['community', 'feed', 'listing', 'article'],
    patterns: ['editorial-article', 'dashboard-grid'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'spacious'],
    preferredThemes: ['clarity', 'trust'],
    preferredTypeSystems: ['type-system:mobile-feed', 'type-system:doc-modern'],
    preferredSubtokenSets: ['subtoken-set:standard', 'subtoken-set:tinted'],
    preferredFamilies: ['family:soft', 'family:bold'],
    status: 'partial',
    deficiencies: '실시간 피드 스트림 및 소셜 인터랙션(댓글 스레드·반응 바) 전용 패턴 부재',
  },
  education: {
    id: 'education',
    label: '교육·학습',
    purpose: 'editorial-docs',
    pageTypes: ['docs', 'article', 'general'],
    patterns: ['docs-reference', 'editorial-article'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'spacious'],
    preferredThemes: ['academic', 'manual', 'journal'],
    preferredTypeSystems: ['type-system:doc-edu-learning', 'type-system:doc-edu-academic', 'type-system:doc-edu-friendly'],
    preferredSubtokenSets: ['subtoken-set:standard', 'subtoken-set:tinted'],
    preferredFamilies: ['family:quiet', 'family:editorial'],
    status: 'partial',
    deficiencies: '학습 코스 강의 목록, 퀴즈 모듈 및 진도율 트래커 템플릿 부재',
  },
  wellness: {
    id: 'wellness',
    label: '웰니스·건강',
    purpose: 'work-dashboard',
    pageTypes: ['dashboard', 'data', 'listing'],
    patterns: ['dashboard-grid'],
    defaultDensity: 'comfortable',
    allowedDensities: ['comfortable', 'spacious'],
    preferredThemes: ['garden', 'stay', 'clarity'],
    preferredTypeSystems: ['type-system:work-product-soft', 'type-system:mobile-friendly'],
    preferredSubtokenSets: ['subtoken-set:soft-pastel', 'subtoken-set:standard'],
    preferredFamilies: ['family:soft', 'family:quiet'],
    status: 'partial',
    deficiencies: '원형 게이지/활동 링 및 습관 기록기 전용 컴포넌트/패턴 부재',
  },
});

export const DOMAIN_CONTEXT_IDS = Object.freeze(Object.keys(DOMAIN_CONTEXTS));

/** 도메인 별칭 정규화 */
export const DOMAIN_ALIASES = deepFreeze({
  'e-commerce': 'commerce',
  documentation: 'docs',
  'developer-tool': 'devtool',
  mobile: 'mobile-app',
  saas: 'saas-landing',
});

/** 입력받은 context id를 정규화된 도메인 맥락 id로 반환 */
export function normalizeDomainContext(id) {
  if (typeof id !== 'string') return null;
  const direct = id.toLowerCase().trim().replace(/^domain:/, '');
  if (Object.hasOwn(DOMAIN_CONTEXTS, direct)) return direct;
  if (Object.hasOwn(DOMAIN_ALIASES, direct)) return DOMAIN_ALIASES[direct];
  return null;
}

export function isValidDomainContext(id) {
  return normalizeDomainContext(id) !== null;
}

export function getDomainContext(id) {
  const norm = normalizeDomainContext(id);
  return norm ? DOMAIN_CONTEXTS[norm] : null;
}

export function purposeForDomainContext(id) {
  const ctx = getDomainContext(id);
  return ctx ? ctx.purpose : null;
}

export function domainContextsForPurpose(purpose) {
  return DOMAIN_CONTEXT_IDS.filter(id => DOMAIN_CONTEXTS[id].purpose === purpose);
}

/**
 * context 필터를 재료 매칭용 배열로 확장한다.
 * - 기존 pageType인 경우: [context] (기존 호출 100% 호환 보존)
 * - domainContext인 경우: [domainContext.id, ...domainContext.pageTypes]
 * - 명시적 domain 접두사(domain:docs) 또는 isDomain 옵션인 경우: docs/commerce 등 기존 pageType과 이름이 겹쳐도 도메인 맥락으로 확장
 */
export function resolveContextFilter(context, {isDomain = false} = {}) {
  if (!context || typeof context !== 'string') return [];
  const clean = context.trim();
  if (clean.startsWith('domain:')) {
    const domain = getDomainContext(clean);
    if (domain) return [...new Set([domain.id, ...domain.pageTypes])];
  }
  if (isDomain) {
    const domain = getDomainContext(clean);
    if (domain) return [...new Set([domain.id, ...domain.pageTypes])];
  }
  if (pageTypeIds.includes(clean)) {
    return [clean];
  }
  const domain = getDomainContext(clean);
  if (domain) {
    return [...new Set([domain.id, ...domain.pageTypes])];
  }
  return [clean];
}
