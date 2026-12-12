import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {Thumb} from '@/features/explore/Thumb';
import {CIVIC_LEARNING_PRESETS,civicLearningSelection,civicLearningHref,civicLearningRenderHref} from '@/features/platform/civic-learning-selection.mjs';
import {civicLearningForPreset} from '@/features/platform/civic-learning.server';
import styles from '@/features/platform/platform.module.css';
export const metadata={title:'교육·의료·인사·공공 작업 공간 | Studio',description:'교육·방문 기록·지원자 평가·공공 신청 합성 견본'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function CivicLearningPage({searchParams}:Props){
 const sp=await searchParams;
 const q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const selection=civicLearningSelection(q),preset=selection?CIVIC_LEARNING_PRESETS.find(p=>p.id===selection.preset):null;
 const result=selection?civicLearningForPreset(selection):null;
 return <PageShell eyebrow="Studio · 교육·의료·인사·공공" title="교육·의료·인사·공공 작업 공간" lead="교육 평가, 방문 기록, 지원자 평가 및 공공 신청의 합성 견본입니다. 실제 시험·진료·채용 판단·행정 접수 없음.">
  <nav aria-label="Studio 작업 방식"><Link href="/studio/assemble" prefetch={false}>일반 디자인 조립</Link> · <Link href="/studio/agent-runs" prefetch={false}>AI 실행 작업 공간</Link> · <Link href="/studio" prefetch={false}>문서·템플릿 편집</Link></nav>
  {!selection||!preset?<p role="alert" data-testid="civic-learning-invalid">지원하지 않는 견본 또는 표시 설정입니다. <Link href="/studio/civic-learning">기본 견본으로</Link></p>:
   !result?.ok?<p role="alert" data-testid="civic-learning-invalid">Core 조립에 실패했습니다. {result?.errors.map(e=>e.code+': '+e.message).join(' / ')}</p>:
   <StudioWorkspace id="civic-learning" controlLabel="업무 견본 선택" initialInspectorOpen
    controls={<>
     <h4 className={styles.ctlTitle}>시나리오</h4>
     <ul className={styles.chips}>{CIVIC_LEARNING_PRESETS.map(p=><li key={p.id}><Link href={civicLearningHref({...selection,preset:p.id})} aria-current={selection.preset===p.id?'true':undefined} prefetch={false}>{p.label}</Link></li>)}</ul>
     <p>{preset.description}</p>
     <h4 className={styles.ctlTitle}>표시 모드</h4><ul className={styles.chips}>{['light','dark'].map(mode=><li key={mode}><Link href={civicLearningHref({...selection,mode})} aria-current={selection.mode===mode?'true':undefined} prefetch={false}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
     <h4 className={styles.ctlTitle}>화면 폭</h4><ul className={styles.chips}>{[1280,390].map(device=><li key={device}><Link href={civicLearningHref({...selection,device})} aria-current={selection.device===device?'true':undefined} prefetch={false}>{device===390?'모바일 390':'데스크톱 1280'}</Link></li>)}</ul>
     <h4 className={styles.ctlTitle}>기반 목적 재료</h4><ul><li><Link href="/components/purpose/table/inspector">키·값 검사기</Link></li></ul><p>기존 검사기 기반 문서를 도메인별 상호작용으로 확장합니다.</p>
    </>}
    preview={<section data-testid="civic-learning-preview" data-selection={JSON.stringify(selection)}><h2 className="section-title">{preset.label}</h2><Thumb src={civicLearningRenderHref(selection)} title="교육·의료·인사·공공 작업 공간 미리보기" width={selection.device} height={selection.device===390?844:900} interactive retainOnScroll/><p><a href={civicLearningRenderHref(selection)} target="_blank" rel="noreferrer">실제 HTML 열기</a></p></section>}
    inspector={<><p>Core 기반 문서 조립 통과. 향상된 HTML과 업무 기록 JSON은 같은 견본 요청을 사용합니다.</p>
     <ul data-testid="civic-learning-exports"><li><a data-testid="civic-learning-html" href={civicLearningRenderHref(selection,'standalone',true)}>상호작용 HTML 내보내기</a></li><li><a data-testid="civic-learning-envelope" href={civicLearningRenderHref(selection,'envelope',true)}>업무 기록 JSON 내보내기</a></li><li><a data-testid="civic-learning-blueprint" href={civicLearningRenderHref(selection,'base-blueprint',true)}>기반 Blueprint 내보내기</a></li></ul>
     <p>업무 기록 JSON(version 1)은 assembleCivicLearningWorkspace로 전체 화면을 재생합니다. 기반 Blueprint는 기본 문서만 재생합니다. 평가 및 신청의 로컬 초안은 견본 내부에서 별도 JSON을 복사할 수 있습니다. 서버 다운로드는 원본 견본입니다.</p></>}/>}
 </PageShell>;
}
