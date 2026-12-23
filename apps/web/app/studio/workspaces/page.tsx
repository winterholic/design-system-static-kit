import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioModeNav} from '@/features/studio/components/StudioModeNav';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {StudioDeviceLink,StudioDevicePreview} from '@/features/platform/StudioDevicePreview';
import {Unavailable} from '@/features/platform/Unavailable';
import {assembleDesign,platformReady} from '@/features/platform/platform.server';
import {renderSrc,encodeRequest,MAX_REQUEST_TOKEN} from '@/features/platform/render-url';
import {API_WORKSPACE_PRESETS,IDE_WORKSPACE_PRESET} from '@/features/platform/workspace-presets.mjs';
import type {AssembleRequest} from '@/features/platform/types';
import styles from '@/features/platform/platform.module.css';

export const metadata={title:'전문 작업 공간 | Studio',description:'실제 Core 재료를 조합한 작업 공간 견본과 내보내기'};
const CASES=[{id:'timeout',label:'응답 시간 초과'},{id:'success',label:'응답 성공'},{id:'pending',label:'응답 대기'},{id:'ide',label:'개발 작업대'}] as const;
type Case=typeof CASES[number]['id'];
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function WorkspacePage({searchParams}:Props){
 const q=await searchParams;
 const selected=q.scenario??'timeout',mode=q.mode??'light';
 const valid=typeof selected==='string'&&CASES.some(c=>c.id===selected)&&(mode==='light'||mode==='dark');
 const href=(scenario:Case,m:'light'|'dark')=>'/studio/workspaces?'+new URLSearchParams({scenario,mode:m}).toString();
 return <PageShell eyebrow="Studio · 전문 작업 공간" title="전문 작업 공간" lead="등록된 목적 재료를 실제 페이지로 조립합니다. 합성 데이터의 읽기 전용 견본이며 실제 HTTP 요청·파일 저장·빌드를 수행하지 않습니다.">
  <StudioModeNav active="workspaces" assembleEnabled={platformReady()}/>
  <p><Link href="/studio/layouts" prefetch={false}>레이아웃 작업대 · 등록 배치 재료 비교</Link></p>
  {!platformReady()?<Unavailable what="전문 작업 공간"/>:!valid?<section className="note" role="alert" data-testid="workspace-invalid"><p>지원하지 않는 견본 또는 표시 모드입니다. 내보내기를 제공하지 않습니다.</p><Link href="/studio/workspaces">기본 견본으로</Link></section>:
   <WorkspaceResult scenario={selected as Case} mode={mode as 'light'|'dark'} href={href}/>}
 </PageShell>;
}
function WorkspaceResult({scenario,mode,href}:{scenario:Case;mode:'light'|'dark';href:(s:Case,m:'light'|'dark')=>string}){
 const request:AssembleRequest={...(scenario==='ide'?IDE_WORKSPACE_PRESET:API_WORKSPACE_PRESETS[scenario]),mode};
 const result=encodeRequest(request).length<=MAX_REQUEST_TOKEN?assembleDesign(request):null;
 const candidate=result?.ok?result.value.candidates[0]:null;
 const ready=Boolean(candidate?.value.blueprint&&candidate.quality.ok);
 const src=ready?renderSrc(request):undefined;
 const controls=<>
   <h4 className={styles.ctlTitle}>작업 공간 시나리오</h4>
   <ul className={styles.chips}>{CASES.map(c=><li key={c.id}><StudioDeviceLink href={href(c.id,mode)} aria-current={scenario===c.id?'true':undefined} prefetch={false}>{c.label}</StudioDeviceLink></li>)}</ul>
   <h4 className={styles.ctlTitle}>표시 모드</h4>
   <ul className={styles.chips}>{(['light','dark'] as const).map(m=><li key={m}><StudioDeviceLink href={href(scenario,m)} aria-current={mode===m?'true':undefined} prefetch={false}>{m==='light'?'라이트':'다크'}</StudioDeviceLink></li>)}</ul>
   <p>목적 재료</p><ul>{scenario==='ide'?<><li><Link href="/components/purpose/table/tree" prefetch={false}>파일 트리</Link></li><li><Link href="/components/purpose/table/diff" prefetch={false}>변경 비교</Link></li></>:<li><Link href="/components/purpose/table/inspector" prefetch={false}>키·값 검사기</Link> × 2</li>}{scenario!=='pending'?<li><Link href="/components/purpose/table/log-viewer" prefetch={false}>로그 보기</Link></li>:null}</ul>
  </>;
 const preview=<section data-testid="workspace-result" data-request={JSON.stringify(request)}><h2 className="section-title">{scenario==='ide'?'개발 작업대':'API 요청 추적'}</h2>
  {ready?<><StudioDevicePreview src={src} title={scenario==='ide'?'개발 작업대':'API 관측 작업 공간'}/><p><a href={src} target="_blank" rel="noreferrer">실제 HTML 열기</a></p></>:<p role="alert">Core가 이 조립을 승인하지 않았습니다. {result&&!result.ok?result.errors.map(e=>e.code+': '+e.message).join(' / '):'요청 또는 출력 확인 필요'}</p>}
 </section>;
 const inspector=ready?<><p>Core 조립 및 검사 통과</p><p>견본 입력과 동일한 조립 요청으로 내려받습니다.</p><ul>
  <li><a data-testid="workspace-html" href={renderSrc(request,{part:'standalone',download:true})}>HTML 내보내기</a></li>
  <li><a href={renderSrc(request,{part:'css',download:true})}>CSS 내보내기</a></li>
  <li><a href={renderSrc(request,{part:'manifest',download:true})}>Manifest 내보내기</a></li>
  <li><a data-testid="workspace-blueprint" href={renderSrc(request,{part:'blueprint',download:true})}>Blueprint 내보내기</a></li>
 </ul></>:<p>검사 실패 또는 출력 미확정으로 내보내기를 제공하지 않습니다.</p>;
 return <StudioWorkspace id="workspace-preset" controlLabel="견본 선택" controls={controls} preview={preview} inspector={inspector}/>;
}
