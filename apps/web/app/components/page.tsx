import {PageShell} from '@/shell/PageShell';
import {CatalogList} from '@/features/components/CatalogList';
import {readCatalogIndex} from '@/features/components/catalog-index.server';
import {readCatalogQuery} from '@/features/components/catalog-model.mjs';

export const metadata = {title: 'Components'};

type Props = {searchParams: Promise<Record<string, string | string[] | undefined>>};
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;

export default async function ComponentsPage({searchParams}: Props) {
  const params = await searchParams;
  const catalogIndex = readCatalogIndex();
  const query = readCatalogQuery({get: (name: string) => first(params[name])});
  const family = first(params.family) ?? 'family:soft';
  const familyOptions = catalogIndex.materials
    .filter(material => material.kind === 'family')
    .map(material => ({id: material.id, label: material.label}));
  return (
    <PageShell eyebrow="Components" title="컴포넌트 카탈로그" lead="기본 UI부터 복합 화면까지, 필요한 컴포넌트를 찾고 실제 렌더를 비교하세요. 상세 화면에서 변형을 확인하고 조립에 사용합니다.">
      <CatalogList category={query.category} q={query.q} page={query.page} family={family}
        counts={Object.fromEntries(catalogIndex.categories.map(item => [item.id, item.itemCount]))} familyOptions={familyOptions} />
    </PageShell>
  );
}
