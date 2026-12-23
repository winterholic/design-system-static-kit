import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {StudioDeviceLink,StudioDevicePreview} from '@/features/platform/StudioDevicePreview';
import {assembleDesign,platformReady} from '@/features/platform/platform.server';
import {renderSrc,encodeRequest,MAX_REQUEST_TOKEN} from '@/features/platform/render-url';
import {DOMAIN_PAGE_SCENARIOS,domainPageSelection,domainPageRequest,domainPageHref} from '@/features/platform/domain-page-scenarios.mjs';
import styles from '@/features/platform/platform.module.css';

export const metadata={title:'도메인별 실제 페이지 | Studio',description:'등록 재료로 조립한 합성 업무·편집 페이지의 정상 및 예외 사례'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function DomainPages({searchParams}:Props){
 const raw=await searchParams;
 const query=new URLSearchParams(Object.entries(raw).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const s=domainPageSelection(query);
 if(!s||!platformReady())return <PageShell eyebrow="Studio · 도메인 견본" title="도메인별 실제 페이지"><p role="alert">지원하지 않는 견본 요청이거나 Core를 사용할 수 없습니다.</p><Link href="/studio/domain-pages" prefetch={false}>기본 견본으로</Link></PageShell>;
 const request=domainPageRequest(s);
 const result=encodeRequest(request).length<=MAX_REQUEST_TOKEN?assembleDesign(request):null;
 const candidate=result?.ok?result.value.candidates[0]:null;
 const ready=Boolean(candidate?.quality.ok&&candidate.value.blueprint);
 const src=ready?renderSrc(request):undefined;
 const controls=<>
  <h3 className={styles.ctlTitle}>도메인 과업</h3>
  <ul className={styles.chips} aria-label="도메인 페이지">{DOMAIN_PAGE_SCENARIOS.map(scenario=><li key={scenario.id}><StudioDeviceLink href={domainPageHref({...s,scenario,state:'normal'})} prefetch={false} aria-current={s.scenario.id===scenario.id?'true':undefined}>{scenario.label}</StudioDeviceLink></li>)}</ul>
  <h3 className={styles.ctlTitle}>상황</h3>
  <ul className={styles.chips} aria-label="견본 상황">{(['normal','edge'] as const).map(state=><li key={state}><StudioDeviceLink href={domainPageHref({...s,state})} prefetch={false} aria-current={s.state===state?'true':undefined}>{state==='normal'?'정상':'예외'}</StudioDeviceLink></li>)}</ul>
  <h3 className={styles.ctlTitle}>색 모드</h3>
  <ul className={styles.chips} aria-label="색 모드">{(['light','dark'] as const).map(mode=><li key={mode}><StudioDeviceLink href={domainPageHref({...s,mode})} prefetch={false} aria-current={s.mode===mode?'true':undefined}>{mode==='light'?'라이트':'다크'}</StudioDeviceLink></li>)}</ul>
  <p>{s.scenario.domain} · {s.scenario.task}</p><p className={styles.meta}>{s.scenario.limit}</p>
 </>;
 const preview=<section data-testid="domain-page-result" data-request={JSON.stringify(request)}><h2 className="section-title">{s.scenario.label} · {s.state==='normal'?'정상':'예외'}</h2>
 {ready?<><StudioDevicePreview src={src} title={s.scenario.label}/><p><a href={src} target="_blank" rel="noreferrer">실제 HTML 열기</a></p></>:<p role="alert">Core 조립 또는 품질 검사 실패. {result&&!result.ok?result.errors.map(e=>e.code+': '+e.message).join(' / '):'출력 미확정'}</p>}</section>;
 const inspector=<><p>{ready?'Core 조립 및 품질 검사 통과':'출력 미확정 · 내보내기 제공 안 함'}</p><p className={styles.meta}>합성 데이터의 한 페이지 견본입니다. 도메인 전체 구현을 뜻하지 않습니다.</p>
 {ready?<ul><li><a data-testid="domain-page-html" href={renderSrc(request,{part:'standalone',download:true})}>HTML</a></li><li><a href={renderSrc(request,{part:'css',download:true})}>CSS</a></li><li><a href={renderSrc(request,{part:'manifest',download:true})}>Manifest</a></li><li><a href={renderSrc(request,{part:'blueprint',download:true})}>Blueprint</a></li></ul>:null}
 <details><summary>정확한 조립 요청</summary><pre className={styles.domainRequest}>{JSON.stringify(request,null,2)}</pre></details></>;
 return <PageShell eyebrow="Studio · 도메인 견본" title="도메인별 실제 페이지" lead="등록된 Core 재료로 업무 과업의 정상 및 예외 상황을 조립하고 같은 요청으로 결과를 내보냅니다.">
 <nav aria-label="Studio 탐색"><Link href="/studio/assemble" prefetch={false}>범용 조립</Link> · <Link href="/studio/library" prefetch={false}>전문 디자인 백과사전</Link> · <Link href="/studio/page-compose" prefetch={false}>복합 페이지 조립</Link></nav>
 <StudioWorkspace id="domain-pages" controlLabel="페이지 견본 설정" controls={controls} preview={preview} inspector={inspector}/>
 </PageShell>;
}
