import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {Thumb} from '@/features/explore/Thumb';
import {AGENT_RUN_PRESETS,agentSelection,agentHref,agentRenderHref} from '@/features/platform/agent-run-selection.mjs';
import {agentRunForPreset} from '@/features/platform/agent-run.server';
import styles from '@/features/platform/platform.module.css';
export const metadata={title:'AI 실행 작업 공간 | Studio',description:'대화·인용·실행 의존 관계를 검토하는 합성 견본'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function AgentRunsPage({searchParams}:Props){
 const sp=await searchParams;
 const q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const selection=agentSelection(q),preset=selection?AGENT_RUN_PRESETS.find(p=>p.id===selection.preset):null;
 const result=selection?agentRunForPreset(selection):null;
 return <PageShell eyebrow="Studio · AI 실행" title="AI 실행 작업 공간" lead="대화 근거와 실행 관계를 검토하는 합성 견본입니다. 실제 모델 호출이나 도구 실행은 하지 않습니다.">
  <nav aria-label="Studio 작업 방식"><Link href="/studio/assemble" prefetch={false}>일반 디자인 조립</Link> · <Link href="/studio" prefetch={false}>문서·템플릿 편집</Link></nav>
  {!selection||!preset?<p role="alert" data-testid="agent-invalid">지원하지 않는 견본 또는 표시 설정입니다. <Link href="/studio/agent-runs">기본 견본으로</Link></p>:
   !result?.ok?<p role="alert" data-testid="agent-invalid">Core 조립에 실패했습니다. {result?.errors.map(e=>e.code+': '+e.message).join(' / ')}</p>:
   <StudioWorkspace id="agent-run" controlLabel="실행 견본 선택" initialInspectorOpen
    controls={<>
     <h4 className={styles.ctlTitle}>시나리오</h4>
     <ul className={styles.chips}>{AGENT_RUN_PRESETS.map(p=><li key={p.id}><Link href={agentHref({...selection,preset:p.id})} aria-current={selection.preset===p.id?'true':undefined} prefetch={false}>{p.label}</Link></li>)}</ul>
     <p>{preset.description}</p>
     <h4 className={styles.ctlTitle}>표시 모드</h4><ul className={styles.chips}>{['light','dark'].map(mode=><li key={mode}><Link href={agentHref({...selection,mode})} aria-current={selection.mode===mode?'true':undefined} prefetch={false}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
     <h4 className={styles.ctlTitle}>화면 폭</h4><ul className={styles.chips}>{[1280,390].map(device=><li key={device}><Link href={agentHref({...selection,device})} aria-current={selection.device===device?'true':undefined} prefetch={false}>{device===390?'모바일 390':'데스크톱 1280'}</Link></li>)}</ul>
     <h4 className={styles.ctlTitle}>기반 목적 재료</h4><ul><li><Link href="/components/purpose/table/inspector">키·값 검사기</Link></li><li><Link href="/components/purpose/table/log-viewer">로그 보기</Link></li></ul><p>대화 및 그래프는 이 기반 문서의 별도 작업 공간 확장입니다.</p>
    </>}
    preview={<section data-testid="agent-preview" data-selection={JSON.stringify(selection)}><h2 className="section-title">{preset.label}</h2><Thumb src={agentRenderHref(selection)} title="AI 실행 작업 공간 미리보기" width={selection.device} height={selection.device===390?844:900} interactive retainOnScroll/><p><a href={agentRenderHref(selection)} target="_blank" rel="noreferrer">실제 HTML 열기</a></p></section>}
    inspector={<><p>Core 기반 문서 조립 통과. 향상된 HTML과 실행 기록 JSON은 같은 견본 요청을 사용합니다.</p>
     <ul data-testid="agent-exports"><li><a data-testid="agent-html" href={agentRenderHref(selection,'standalone',true)}>상호작용 HTML 내보내기</a></li><li><a data-testid="agent-envelope" href={agentRenderHref(selection,'envelope',true)}>실행 기록 JSON 내보내기</a></li><li><a data-testid="agent-blueprint" href={agentRenderHref(selection,'base-blueprint',true)}>기반 Blueprint 내보내기</a></li></ul>
     <p>실행 기록 JSON(version 1)은 공개 서비스 assembleAgentRun으로 전체 화면을 재생합니다. 기반 Blueprint는 읽기 전용 기본 문서만 재생하며 그래프와 승인 시연은 포함하지 않습니다.</p></>}/>}
 </PageShell>;
}
