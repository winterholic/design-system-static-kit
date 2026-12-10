import {PageShell} from '@/shell/PageShell';
import {MaterialsNav} from '@/features/materials/MaterialsNav';
import {CatalogList} from '@/features/components/CatalogList';
import {readCatalogOverview} from '@/features/components/catalog-index.server';
import {readCatalogQuery, readCatalogKind} from '@/features/components/catalog-model.mjs';

export const metadata = {title: 'Components'};

type Props = {searchParams: Promise<Record<string, string | string[] | undefined>>};
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;

export default async function ComponentsPage({searchParams}: Props) {
  const params = await searchParams;
  const {counts, familyOptions, kindOptions} = readCatalogOverview();
  const query = readCatalogQuery({get: (name: string) => first(params[name])});
  const kind = readCatalogKind({get: (name: string) => first(params[name])}, kindOptions);
  const family = first(params.family) ?? 'family:soft';
  return (
    <PageShell eyebrow="Library · Components" title="컴포넌트 카탈로그" lead="기본 UI부터 복합 화면까지, 필요한 컴포넌트를 찾고 실제 렌더를 비교하세요. 상세 화면에서 변형을 확인하고 조립에 사용합니다.">
      <MaterialsNav current="components" />
      <CatalogList kind={kind} kindOptions={kindOptions} category={query.category} q={query.q} page={query.page} family={family}
        counts={counts} familyOptions={familyOptions} />
    </PageShell>
  );
}
