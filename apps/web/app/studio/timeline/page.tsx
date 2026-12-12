import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {Thumb} from '@/features/explore/Thumb';
import {TIMELINE_PRESETS,timelineSelection,timelineHref,timelineRenderHref} from '@/features/platform/timeline-selection.mjs';
import {timelineForPreset} from '@/features/platform/timeline.server';
import styles from '@/features/platform/platform.module.css';
export const metadata={title:'시간축 작업 공간 | Studio',description:'프로젝트·예약·멀티트랙 시간축 견본'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function TimelinePage({searchParams}:Props){
 const sp=await searchParams;
 const q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const selection=timelineSelection(q),preset=selection?TIMELINE_PRESETS.find(p=>p.id===selection.preset):null;
 const result=selection?timelineForPreset(selection):null;
 return <PageShell eyebrow="Studio · 시간축" title="시간축 작업 공간" lead="프로젝트 일정, 예약표, 영상 트랙을 검토하고 로컬 초안을 편집합니다. 실제 예약이나 미디어 실행은 하지 않습니다.">
  <nav aria-label="Studio 작업 방식"><Link href="/studio/assemble" prefetch={false}>일반 디자인 조립</Link> · <Link href="/studio/agent-runs" prefetch={false}>AI 실행 작업 공간</Link> · <Link href="/studio" prefetch={false}>문서·템플릿 편집</Link></nav>
  {!selection||!preset?<p role="alert" data-testid="timeline-invalid">지원하지 않는 견본 또는 표시 설정입니다. <Link href="/studio/timeline">기본 견본으로</Link></p>:
   !result?.ok?<p role="alert" data-testid="timeline-invalid">Core 조립에 실패했습니다. {result?.errors.map(e=>e.code+': '+e.message).join(' / ')}</p>:
   <StudioWorkspace id="timeline" controlLabel="시간축 견본 선택" initialInspectorOpen
    controls={<>
     <h4 className={styles.ctlTitle}>시나리오</h4>
     <ul className={styles.chips}>{TIMELINE_PRESETS.map(p=><li key={p.id}><Link href={timelineHref({...selection,preset:p.id})} aria-current={selection.preset===p.id?'true':undefined} prefetch={false}>{p.label}</Link></li>)}</ul>
     <p>{preset.description}</p>
     <h4 className={styles.ctlTitle}>표시 모드</h4><ul className={styles.chips}>{['light','dark'].map(mode=><li key={mode}><Link href={timelineHref({...selection,mode})} aria-current={selection.mode===mode?'true':undefined} prefetch={false}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
     <h4 className={styles.ctlTitle}>화면 폭</h4><ul className={styles.chips}>{[1280,390].map(device=><li key={device}><Link href={timelineHref({...selection,device})} aria-current={selection.device===device?'true':undefined} prefetch={false}>{device===390?'모바일 390':'데스크톱 1280'}</Link></li>)}</ul>
     <h4 className={styles.ctlTitle}>기반 목적 재료</h4><ul><li><Link href="/components/purpose/table/inspector">키·값 검사기</Link></li></ul><p>시간축은 기반 검사기 문서의 별도 작업 공간 확장입니다.</p>
    </>}
    preview={<section data-testid="timeline-preview" data-selection={JSON.stringify(selection)}><h2 className="section-title">{preset.label}</h2><Thumb src={timelineRenderHref(selection)} title="시간축 작업 공간 미리보기" width={selection.device} height={selection.device===390?844:900} interactive retainOnScroll/><p><a href={timelineRenderHref(selection)} target="_blank" rel="noreferrer">실제 HTML 열기</a></p></section>}
    inspector={<><p>Core 기반 문서 조립 통과. 향상된 HTML과 시간축 기록 JSON은 같은 견본 요청을 사용합니다.</p>
     <ul data-testid="timeline-exports"><li><a data-testid="timeline-html" href={timelineRenderHref(selection,'standalone',true)}>상호작용 HTML 내보내기</a></li><li><a data-testid="timeline-envelope" href={timelineRenderHref(selection,'envelope',true)}>시간축 기록 JSON 내보내기</a></li><li><a data-testid="timeline-blueprint" href={timelineRenderHref(selection,'base-blueprint',true)}>기반 Blueprint 내보내기</a></li></ul>
     <p>시간축 기록 JSON(version 1)은 assembleTimeline로 전체 화면을 재생합니다. 기반 Blueprint는 기본 문서만 재생합니다. 로컬 편집 초안은 미리보기에서 별도 JSON을 복사하며 이 다운로드에는 반영되지 않습니다.</p></>}/>}
 </PageShell>;
}
