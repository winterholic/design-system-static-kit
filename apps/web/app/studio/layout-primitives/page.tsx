import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {LayoutPartExport} from '@/features/platform/LayoutPartExport';
import {ClusterPrimitiveViewport} from '@/features/platform/ClusterPrimitiveViewport';
import {CLUSTER_KIND,CLUSTER_MODE,CLUSTER_PATTERN,clusterPrimitiveSelection,clusterPrimitiveHref,renderClusterPrimitive} from '@/features/platform/cluster-primitive-studio.mjs';
import styles from '@/features/platform/platform.module.css';
export const metadata={title:'Cluster 배치 원형 견본 | Studio',description:'등록 ERP 패턴 toolbar에서 실제 Core 버튼·태그 나열의 줄바꿈을 비교합니다.'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function LayoutPrimitivePage({searchParams}:Props){
 const raw=await searchParams;
 const q=new URLSearchParams(Object.entries(raw).flatMap(([key,value])=>Array.isArray(value)?value.map(v=>[key,v]):value===undefined?[]:[[key,value]]) as [string,string][]);
 const selection=clusterPrimitiveSelection(q);
 return <PageShell eyebrow="Studio · 배치 원형" title="Cluster 나열 견본" lead="Cluster는 독립 부품이 아니라 등록된 레거시 패턴의 버튼·태그 줄바꿈 원형입니다. 실제 ERP toolbar 선택과 Core 출력으로 폭에 따른 줄바꿈을 비교합니다.">
  <nav aria-label="Studio 탐색"><Link href="/studio/layouts" prefetch={false}>레이아웃 슬롯</Link> · <Link href="/studio/layout-parts" prefetch={false}>직접 배치 부품</Link></nav>
  {selection?<Selected selection={selection}/>:<section role="alert" data-testid="cluster-primitive-invalid">지원하지 않는 Cluster 선택입니다. <Link href="/studio/layout-primitives">기본 견본 열기</Link></section>}
 </PageShell>;
}
function Selected({selection:s}:{selection:NonNullable<ReturnType<typeof clusterPrimitiveSelection>>}){
 const result=renderClusterPrimitive(s);
 const files=result.ok?{...result.files,'request.json':JSON.stringify(result.request,null,2)+'\n'}:null;
 const controls=<>
  <h3 className={styles.ctlTitle}>등록 toolbar 견본</h3>
  <ul className={styles.chips} aria-label="Cluster 종류">{CLUSTER_KIND.map(kind=><li key={kind}><Link href={clusterPrimitiveHref({...s,kind})} prefetch={false} aria-current={kind===s.kind?'true':undefined}>{kind==='actions'?'버튼 나열':'태그 나열'}</Link></li>)}</ul>
  <h3 className={styles.ctlTitle}>표시 모드</h3>
  <ul className={styles.chips} aria-label="표시 모드">{CLUSTER_MODE.map(mode=><li key={mode}><Link href={clusterPrimitiveHref({...s,mode})} prefetch={false} aria-current={mode===s.mode?'true':undefined}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
  <p className={styles.meta}>등록 패턴 {CLUSTER_PATTERN} · toolbar 슬롯</p>
  <Link href="/components/layout-primitive%3Acluster" prefetch={false}>등록 원형 상세 보기</Link>
 </>;
 const preview=<section data-testid="cluster-primitive-result" data-kind={s.kind} data-mode={s.mode}>
  <h2 className="section-title">{s.kind==='actions'?'버튼 나열':'태그 나열'}</h2>
  {result.ok?<ClusterPrimitiveViewport key={s.kind+'-'+s.mode} html={result.html}/>:<p role="alert" data-testid="cluster-primitive-refused">{result.reason}</p>}
 </section>;
 const inspector=files?<><h3 className={styles.ctlTitle}>실제 Core 컴파일 파일</h3><LayoutPartExport files={files} bundleName="layout-primitive-files.json" testId="layout-primitive"/><p className={styles.meta}>내보내기는 선택된 ERP 패턴 전체의 컴파일 결과입니다. 독립 Cluster 컴포넌트나 새 페이지 조립 키는 추가하지 않습니다.</p><h3 className={styles.ctlTitle}>재현 요청</h3><pre data-testid="cluster-primitive-replay" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{files['request.json']}</pre></>:<p>Core 거부 · 파일 없음</p>;
 return <StudioWorkspace id="cluster-primitive-studio" controlLabel="Cluster 견본 선택" controls={controls} preview={preview} inspector={inspector} initialInspectorOpen/>;
}
