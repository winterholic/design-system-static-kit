import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {Thumb} from '@/features/explore/Thumb';
import {SPATIAL_PRESETS,spatialSelection,spatialHref,spatialRenderHref} from '@/features/platform/spatial-selection.mjs';
import {spatialForPreset} from '@/features/platform/spatial.server';
import styles from '@/features/platform/platform.module.css';
export const metadata={title:'공간형 작업 공간 | Studio',description:'좌석·물류 경로·시설 상태의 합성 견본'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function SpatialPage({searchParams}:Props){
 const sp=await searchParams;
 const q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const selection=spatialSelection(q),preset=selection?SPATIAL_PRESETS.find(p=>p.id===selection.preset):null;
 const result=selection?spatialForPreset(selection):null;
 return <PageShell eyebrow="Studio · 공간형" title="공간형 작업 공간" lead="좌석, 위치 경로, 시설 상태를 합성 격자로 검토합니다. 실제 지도 조회, 예약 및 설비 제어는 하지 않습니다.">
  <nav aria-label="Studio 작업 방식"><Link href="/studio/assemble" prefetch={false}>일반 디자인 조립</Link> · <Link href="/studio/agent-runs" prefetch={false}>AI 실행 작업 공간</Link> · <Link href="/studio" prefetch={false}>문서·템플릿 편집</Link></nav>
  {!selection||!preset?<p role="alert" data-testid="spatial-invalid">지원하지 않는 견본 또는 표시 설정입니다. <Link href="/studio/spatial">기본 견본으로</Link></p>:
   !result?.ok?<p role="alert" data-testid="spatial-invalid">Core 조립에 실패했습니다. {result?.errors.map(e=>e.code+': '+e.message).join(' / ')}</p>:
   <StudioWorkspace id="spatial" controlLabel="공간 견본 선택" initialInspectorOpen
    controls={<>
     <h4 className={styles.ctlTitle}>시나리오</h4>
     <ul className={styles.chips}>{SPATIAL_PRESETS.map(p=><li key={p.id}><Link href={spatialHref({...selection,preset:p.id})} aria-current={selection.preset===p.id?'true':undefined} prefetch={false}>{p.label}</Link></li>)}</ul>
     <p>{preset.description}</p>
     <h4 className={styles.ctlTitle}>표시 모드</h4><ul className={styles.chips}>{['light','dark'].map(mode=><li key={mode}><Link href={spatialHref({...selection,mode})} aria-current={selection.mode===mode?'true':undefined} prefetch={false}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
     <h4 className={styles.ctlTitle}>화면 폭</h4><ul className={styles.chips}>{[1280,390].map(device=><li key={device}><Link href={spatialHref({...selection,device})} aria-current={selection.device===device?'true':undefined} prefetch={false}>{device===390?'모바일 390':'데스크톱 1280'}</Link></li>)}</ul>
     <h4 className={styles.ctlTitle}>기반 목적 재료</h4><ul><li><Link href="/components/purpose/table/inspector">키·값 검사기</Link></li></ul><p>공간 격자는 기반 검사기 문서의 별도 작업 공간 확장입니다.</p>
    </>}
    preview={<section data-testid="spatial-preview" data-selection={JSON.stringify(selection)}><h2 className="section-title">{preset.label}</h2><Thumb src={spatialRenderHref(selection)} title="공간형 작업 공간 미리보기" width={selection.device} height={selection.device===390?844:900} interactive retainOnScroll/><p><a href={spatialRenderHref(selection)} target="_blank" rel="noreferrer">실제 HTML 열기</a></p></section>}
    inspector={<><p>Core 기반 문서 조립 통과. 향상된 HTML과 공간 기록 JSON은 같은 견본 요청을 사용합니다.</p>
     <ul data-testid="spatial-exports"><li><a data-testid="spatial-html" href={spatialRenderHref(selection,'standalone',true)}>상호작용 HTML 내보내기</a></li><li><a data-testid="spatial-envelope" href={spatialRenderHref(selection,'envelope',true)}>공간 기록 JSON 내보내기</a></li><li><a data-testid="spatial-blueprint" href={spatialRenderHref(selection,'base-blueprint',true)}>기반 Blueprint 내보내기</a></li></ul>
     <p>공간 기록 JSON(version 1)은 assembleSpatial로 전체 화면을 재생합니다. 기반 Blueprint는 기본 문서만 재생합니다. 로컬 선택은 실제 예약이나 제어를 의미하지 않으며 다운로드에 포함되지 않습니다.</p></>}/>}
 </PageShell>;
}
