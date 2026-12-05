// 문서 스타일과 타이포그래피 비교에 사용하는 공용 Core 입력.
export const DOC_SAMPLE = {
  name: 'Static Kit Docs',
  title: '시작하기 Getting Started',
  lead: '한글과 English가 섞인 문장에서 숫자 1,234.56과 코드 npm run kit 이 어떻게 읽히는지 확인합니다.',
  sections: [
    {title: '설치 Install', body: '저장소를 내려받고 npm ci 를 실행합니다. 버전은 v2.6.0 이상이어야 하며, 설정 파일은 kit.config.json 입니다.'},
    {title: '첫 화면 만들기', body: 'Blueprint 를 검증한 뒤 build 하면 index.html 과 tokens.css 가 만들어집니다. 접근성 대비 4.5:1 을 넘지 못하면 결과를 만들지 않습니다.'},
    {title: '다음 단계 Next steps', body: '팔레트와 타이포 시스템을 바꿔 보고, 마음에 드는 조합을 코드로 내려받으세요.'},
  ],
};

// 타이포 비교의 다섯 가지 같은 콘텐츠. 화면(TypeCompare)과 시험이 같은 값을 읽도록 한 곳에 둔다.
export const SCENARIOS = {
  saas: {label: 'SaaS 랜딩', purpose: 'saas-landing', content: {name: 'Morrow', title: '팀의 일을 한곳에서 연결하세요', description: '계획부터 결과까지 한 화면에서 확인합니다. 월 ₩18,000부터 시작하세요.'}},
  erp: {label: 'ERP 대시보드', purpose: 'work-dashboard', content: {name: 'Morrow 운영', title: '운영 현황 Operations', kpis: [{label: '활성 사용자 Active', value: '12,840'}, {label: '전환율 Conversion', value: '4.6%'}], table: {title: '최근 주문', columns: ['주문', '고객', '금액'], rows: [['#10421', '김서연', '₩128,000'], ['#10420', 'Daniel Park', '₩54,900']]}}},
  editorial: {label: '에디토리얼', purpose: 'editorial-docs', content: DOC_SAMPLE},
  commerce: {label: '커머스', purpose: 'commerce', content: {name: 'Morrow Market', title: '매일 쓰는 물건을 오래 쓰도록', description: '새 시즌 상품과 가격, 재고 정보를 확인하세요.', products: [{title: 'Field Jacket', price: '₩189,000'}, {title: 'Canvas Bag', price: '₩42,000'}]}},
  mobile: {label: '모바일 앱', purpose: 'work-dashboard', domainContext: 'mobile-app', pattern: 'pattern:mobile-navigation', content: {title: '오늘의 장소', list: {title: '저장한 장소', items: [{title: '북쪽 산책길', description: '저장한 산책 코스입니다.'}, {title: '해안 둘레길', description: '바다를 따라 걷는 코스입니다.'}]}}},
};

// Five systems declare product-domain contexts with no direct legacy pageType match.
// Core still decides whether a selected purpose and domainContext are compatible.
export const TYPE_DOMAIN_CONTEXTS = Object.freeze({
  'doc-edu-friendly': 'education',
  'mobile-friendly': 'mobile-app',
  'work-exp-brutalist': 'admin',
  'work-product-humanist': 'editorial',
  'work-product-soft': 'erp',
});

export function typeDomainContext(id) {
  const shortId = typeof id === 'string' ? id.replace(/^type-system:/, '') : '';
  return TYPE_DOMAIN_CONTEXTS[shortId] ?? null;
}

export function typeDomainScenario(domainContext) {
  return ({education: 'editorial', editorial: 'editorial', 'mobile-app': 'mobile', admin: 'erp', erp: 'erp'})[domainContext] ?? null;
}
