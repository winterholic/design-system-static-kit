import Link from 'next/link';
import {MaterialRelations} from '@/features/materials/MaterialRelations';
import {MaterialsNav, LibraryKindLink} from '@/features/materials/MaterialsNav';
import {notFound} from 'next/navigation';
import {connection} from 'next/server';
import {ComponentDetailTabs} from '@/features/components/ComponentDetailTabs';
import {componentRows, componentView} from '@/features/components/spec.server';
import styles from '@/features/components/components.module.css';

type Props = {params: Promise<{componentId: string}>};

export function generateStaticParams() {
  return componentRows().map(row => ({componentId: row.type}));
}

export async function generateMetadata({params}: Props) {
  const view = componentView((await params).componentId);
  return {title: view ? `${view.label} 부품` : '부품을 찾을 수 없음'};
}

export default async function ComponentPage({params}: Props) {
  // 탭·선택은 클라이언트가 URL에서 읽는다. 직접 열기에서도 첫 HTML이 URL의 탭을 쓰도록 요청마다 렌더한다.
  await connection();
  const {componentId} = await params;
  const view = componentView(componentId);
  if (!view) notFound();

  return <div className="page">
    <p className={styles.crumb}>Library · {view.groupLabel}</p>
    <div className={styles.head}>
      <h1 className="page-title">{view.label}</h1>
      <p className={styles.sub}><code>{view.type}</code></p>
    </div>
    <MaterialsNav current="components" compact />
    {view.material?.kind === 'chart-preset' ? <LibraryKindLink kind="chart-preset">다른 차트 프리셋 보기</LibraryKindLink> : view.material?.kind === 'layout' ? <LibraryKindLink kind="layout">다른 레이아웃 패턴 보기</LibraryKindLink> : null}
    {view.material?.kind==='layout'?<p><Link prefetch={false} href={'/studio/layouts?'+new URLSearchParams({layout:view.type})}>Studio 레이아웃 작업대에서 열기</Link></p>:null}
    {view.material?.kind==='chart-preset'?<p><Link prefetch={false} href={'/studio/charts?'+new URLSearchParams({preset:view.type})}>Studio 차트 데이터 작업대에서 열기</Link></p>:null}
    {view.material?.kind==='layout-component'&&['component:stack','component:container','component:resizable-panel'].includes(view.type)?<p><Link prefetch={false} data-testid="layout-part-studio-handoff" href={'/studio/layout-parts?'+new URLSearchParams({part:view.type})}>Studio 배치 부품 견본에서 열기</Link></p>:null}
    {view.material?.kind==='layout-primitive'&&view.type==='layout-primitive:cluster'?<p><Link prefetch={false} data-testid="cluster-primitive-studio-handoff" href="/studio/layout-primitives">Studio Cluster 견본에서 열기</Link></p>:null}
    <ComponentDetailTabs view={view} />
    {view.material?.kind==='layout'||view.material?.kind==='chart-preset'?<MaterialRelations id={view.type} kind={view.material.kind} />:null}
  </div>;
}
