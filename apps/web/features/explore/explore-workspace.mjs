export const EXPLORE_VIEWS = Object.freeze([
  {id:'gallery', label:'완성 디자인', description:'컴파일된 전체 사례를 검색하고 편집합니다.'},
  {id:'types', label:'페이지 유형', description:'목적에 맞는 페이지 구조부터 찾습니다.'},
  {id:'styles', label:'스타일', description:'같은 시각적 방향의 여러 화면을 둘러봅니다.'},
  {id:'cases', label:'조립 사례', description:'팔레트·세트·타이포를 조합한 실제 사례입니다.'},
  {id:'compare', label:'재료 비교', description:'같은 페이지에서 재료 한 축을 바꿉니다.'},
]);
export function readExploreView(value) {
  return ['types','styles','cases'].includes(value) ? value : 'gallery';
}
export function exploreViewHref(view, query = '') {
  if (view === 'compare') return '/explore/materials';
  const params = new URLSearchParams(query);
  if (view === 'gallery') params.delete('view'); else params.set('view', view);
  return '/explore' + (params.size ? '?' + params.toString() : '');
}
export function exploreGroups(rows, view) {
  const key = view === 'types' ? 'pageType' : 'styleId';
  const label = view === 'types' ? 'pageTypeLabel' : 'styleLabel';
  const groups = new Map();
  for (const row of rows) {
    const id = row[key];
    if (!groups.has(id)) groups.set(id, {id, label:row[label], count:0, representative:row});
    groups.get(id).count++;
  }
  return [...groups.values()];
}
