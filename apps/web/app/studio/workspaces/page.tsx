import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {Thumb} from '@/features/explore/Thumb';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {assembleDesign,platformReady} from '@/features/platform/platform.server';
import {encodeRequest,MAX_REQUEST_TOKEN,renderSrc} from '@/features/platform/render-url';
import {WORKSPACE_SCENARIOS,readWorkspaceSelection,workspaceHref,workspaceRequest} from '@/features/platform/workspace-scenarios.mjs';
import styles from '@/features/platform/platform.module.css';

export const metadata={title:'전문 작업 공간 | Studio',description:'실제 Core 재료를 조합한 전문 작업 공간 견본과 코드 내보내기'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function WorkspacesPage({searchParams}:Props){
 const sp=await searchParams;
 const q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const selection=readWorkspaceSelection(q);
 const scenario=selection?WORKSPACE_SCENARIOS.find(x=>x.id===selection.id):null;
 const request=selection?workspaceRequest(selection.id,selection.mode):null;
 const usable=Boolean(request&&encodeRequest(request).length<=MAX_REQUEST_TOKEN);
 const out=platformReady()&&request&&usable?assembleDesign(request):null;
 const candidate=out?.ok?out.value.candidates[0]:null;
 return <PageShell eyebrow="Studio · 전문 작업 공간" title="작업 공간 견본" lead="기존 목적 컴포넌트를 실제 과업에 맞게 조합하고 동일한 Core 요청으로 미리보기와 코드를 받습니다.">
  <nav className={styles.toolbar} aria-label="Studio 작업 방식"><Link href="/studio/assemble" prefetch={false}>일반 디자인 조립</Link><Link href="/studio" prefetch={false}>문서·템플릿 편집</Link></nav>
  <p className={styles.meta}>합성 데이터의 읽기 전용 페이지 조립입니다. 실제 파일 편집·빌드·HTTP 전송이나 임의 패널 연결은 지원하지 않습니다.</p>
  <div className={styles.toolbar} aria-label="작업 공간 선택">{WORKSPACE_SCENARIOS.map(x=><Link key={x.id} href={workspaceHref({id:x.id,mode:selection?.mode??'light',device:selection?.device??1280})} className={styles.chipLink} prefetch={false} aria-current={scenario?.id===x.id?'page':undefined}>{x.label}</Link>)}</div>
  {!selection||!scenario||!request?<p role="alert" className="note">등록된 작업 공간과 모드를 선택해 주세요.</p>:!out?.ok||!candidate?<p role="alert" className="note" data-testid="workspace-rejected">{out&&!out.ok?out.errors.map(e=>e.code+': '+e.message).join(' / '):'Core 조립 또는 요청 길이 조건을 충족하지 못했습니다.'}</p>:
   <StudioWorkspace id="professional-workspace" controlLabel="견본 설정" initialInspectorOpen
    controls={<div className={styles.workspaceInspectorContent}>
     <h2 className={styles.ctlTitle}>{scenario.label}</h2><p className={styles.meta}>{scenario.description}</p>
     <ul className={styles.chips} aria-label="색 모드">{(['light','dark'] as const).map(mode=><li key={mode}><Link href={workspaceHref({...selection,mode})} aria-current={selection.mode===mode?'true':undefined} prefetch={false}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
     <ul className={styles.chips} aria-label="화면 폭">{[1280,390].map(device=><li key={device}><Link href={workspaceHref({...selection,device})} aria-current={selection.device===device?'true':undefined} prefetch={false}>{device===390?'모바일 390':'데스크톱 1280'}</Link></li>)}</ul>
     <h3 className={styles.ctlTitle}>사용한 목적 재료</h3><ul>{scenario.materials.map(id=><li key={id}><Link href={'/components/purpose/'+id.replace('.','/')} prefetch={false}>{id}</Link></li>)}</ul>
    </div>}
    preview={<div data-testid="workspace-preview" data-request={JSON.stringify(request)}><Thumb src={renderSrc(request)} title={scenario.label+' 미리보기'} width={selection.device} height={selection.device===390?844:900} interactive retainOnScroll /></div>}
    inspector={<div className={styles.workspaceInspectorContent}><p className={styles.meta}>Core 품질 검사: {candidate.quality.ok?'통과':'실패'}</p><p className={styles.meta}>현재 견본의 표준 HTML과 Blueprint입니다. 별도 runtime 확장이나 임시 HTML을 내려받지 않습니다.</p>
     <ul className={styles.exportFiles} aria-label="내려받기" data-testid="workspace-downloads">{(['standalone','css','manifest','blueprint'] as const).map(part=><li key={part}><a href={renderSrc(request,{part,download:true})} data-part={part} download>{{standalone:'완성 HTML',css:'CSS',manifest:'Manifest(JSON)',blueprint:'Blueprint(JSON)'}[part]}</a></li>)}</ul></div>}/>}
 </PageShell>;
}
