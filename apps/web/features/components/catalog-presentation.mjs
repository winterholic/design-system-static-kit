// Presentation policy only: categories, registry IDs and Core contracts stay unchanged.
export const CATALOG_NAV_GROUPS = Object.freeze([
  {label: '전체 탐색', ids: ['all']},
  {label: '기본 UI', ids: ['buttons', 'inputs', 'selection', 'date-time']},
  {label: '데이터와 콘텐츠', ids: ['cards', 'data', 'charts', 'information', 'media']},
  {label: '화면 구성', ids: ['navigation', 'overlays', 'feedback', 'layouts']},
  {label: '서비스 패턴', ids: ['work-patterns', 'commerce', 'mobile']},
]);

const PRESENTATION = Object.freeze({
  buttons: 'compact', inputs: 'control', selection: 'control', 'date-time': 'control',
  cards: 'card', data: 'wide', charts: 'chart', information: 'compact', media: 'card',
  navigation: 'wide', overlays: 'card', feedback: 'control', layouts: 'wide',
  'work-patterns': 'wide', commerce: 'card', mobile: 'mobile',
});

export const CATEGORY_DESCRIPTIONS = Object.freeze({
  all: '기본 컨트롤부터 업무 화면까지, 필요한 종류를 골라 실제 렌더를 비교하세요.',
  buttons: '액션의 목적과 외형이 다른 버튼을 같은 크기의 견본으로 비교하세요.',
  inputs: '텍스트, 숫자, 파일 등 입력 방식에 맞는 컨트롤을 살펴보세요.',
  selection: '선택 방식과 상태가 다른 컨트롤을 비교하세요.',
  'date-time': '날짜와 시간 입력에 적합한 구조를 비교하세요.',
  cards: '정보, 상품, 지표 등 목적별 카드의 구성과 외형을 비교하세요.',
  data: '표와 목록의 전체 구조를 넓은 견본으로 살펴보세요.',
  charts: '실제 데이터 시각화의 형태를 비교하고 Studio에서 편집하세요.',
  information: '작은 정보 표시 요소의 형태를 비교하세요.',
  media: '미디어와 콘텐츠의 배치 방식을 비교하세요.',
  navigation: '이동과 위치 표시의 구조를 넓은 견본으로 비교하세요.',
  overlays: '대화상자와 보조 화면의 구조를 살펴보세요.',
  feedback: '상태와 피드백의 표현 방식을 비교하세요.',
  layouts: '화면 구조와 공간 분배를 넓은 견본으로 비교하세요.',
  'work-patterns': '업무 흐름에 필요한 복합 UI를 살펴보세요.',
  commerce: '상품 탐색부터 주문까지의 구성 요소를 비교하세요.',
  mobile: '작은 화면에 맞는 UI 구조를 비교하세요.',
});

export function catalogPresentation(material, category = 'all') {
  if (material.kind === 'chart-preset') return 'chart';
  if (category === 'mobile' && material.relatedCategories?.includes('mobile')) return 'mobile';
  if (material.kind === 'layout' || material.kind === 'layout-component' || material.kind === 'layout-primitive') return 'wide';
  const categories = material.relatedCategories ?? [];
  if (category !== 'all' && categories.includes(category)) return PRESENTATION[category] ?? 'card';
  return PRESENTATION[categories.find(id => Object.hasOwn(PRESENTATION, id))] ?? 'card';
}
