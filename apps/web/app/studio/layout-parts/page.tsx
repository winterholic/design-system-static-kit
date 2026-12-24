import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {LayoutPartExport} from '@/features/platform/LayoutPartExport';
import {LAYOUT_PART_DEVICES,layoutPartChoices,layoutPartSelection,layoutPartHref,layoutPartResult} from '@/features/platform/layout-parts-studio.mjs';
import styles from '@/features/platform/platform.module.css';
export const metadata={title:'배치 부품 견본 | Studio',description:'등록 Stack, Container, Resizable Panel의 실제 Core 출력과 옵션을 비교합니다.'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function LayoutPartsPage({searchParams}:Props){
 const raw=await searchParams;
 const query=new URLSearchParams(Object.entries(raw).flatMap(([key,value])=>Array.isArray(value)?value.map(v=>[key,v]):value===undefined?[]:[[key,value]]) as [string,string][]);
 const selected=layoutPartSelection(query);
 return <PageShell eyebrow="Studio · 배치 부품" title="배치 부품 견본 작업대" lead="선택한 등록 부품의 실제 Core 간격, 너비와 패널 크기 조절을 확인하고 동일한 HTML과 재현 요청을 내려받습니다. 전체 페이지 조립과는 별도의 견본입니다.">
  <nav aria-label="Studio 탐색"><Link href="/studio/layouts" prefetch={false}>레이아웃 슬롯 작업대</Link> · <Link href="/studio/assemble" prefetch={false}>범용 페이지 조립</Link> · <Link href="/studio/layout-primitives" prefetch={false}>배치 원형 Cluster</Link></nav>
  {selected?<Selected selection={selected}/>:<section role="alert" data-testid="layout-part-invalid">등록되지 않은 부품·옵션·모드 또는 화면 폭입니다. <Link href="/studio/layout-parts">기본 견본 열기</Link></section>}
 </PageShell>;
}
function Selected({selection:s}:{selection:NonNullable<ReturnType<typeof layoutPartSelection>>}){
 const choices=layoutPartChoices(),part=choices.find(c=>c.id===s.part),result=layoutPartResult(s);
 const controls=<>
  <form action="/studio/layout-parts" method="get">
   <label htmlFor="layout-part-choice">등록 배치 부품</label>
   <select id="layout-part-choice" name="part" defaultValue={s.part}>{choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select>
   <input type="hidden" name="mode" value={s.mode}/><input type="hidden" name="device" value={s.device}/>
   <button type="submit">부품 선택</button>
  </form>
  <h3 className={styles.ctlTitle}>등록 옵션</h3>
  <ul className={styles.chips} aria-label="등록 옵션">{part?.options.map(option=><li key={option.id}><Link href={layoutPartHref({...s,option:option.id})} prefetch={false} aria-current={s.option===option.id?'true':undefined}>{option.label}</Link></li>)}</ul>
  <h3 className={styles.ctlTitle}>표시 모드</h3>
  <ul className={styles.chips} aria-label="표시 모드">{['light','dark'].map(mode=><li key={mode}><Link href={layoutPartHref({...s,mode})} prefetch={false} aria-current={s.mode===mode?'true':undefined}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
  <Link href={'/components/'+encodeURIComponent(s.part)} prefetch={false}>등록 재료 상세 보기</Link>
 </>;
 const files=result.ok?result.files:null;
 const interactive=s.part==='component:resizable-panel';
 const preview=<section data-testid="layout-part-result" data-part={s.part} data-option={s.option}>
  <h2 className="section-title">{part?.label}</h2>
  <ul className={styles.chips} aria-label="실제 화면 폭">{LAYOUT_PART_DEVICES.map(device=><li key={device}><Link prefetch={false} href={layoutPartHref({...s,device})} aria-current={s.device===device?'true':undefined}>{device}px</Link></li>)}</ul>
  {interactive?<p>패널 구분선을 끌거나 Tab, 방향키, Home, End로 크기를 조절할 수 있습니다. 부품·옵션·모드·화면 폭을 변경하면 등록 초기 상태로 돌아갑니다. 다운로드는 선택한 등록 초기 상태입니다.</p>:null}
  {files?<div style={{maxWidth:'100%',overflowX:'auto'}} tabIndex={0} aria-label="견본 실제 너비 보기"><iframe key={JSON.stringify([s.part,s.option,s.mode,s.device])} data-testid="layout-part-preview" title="선택한 Core 배치 부품" sandbox={interactive?'allow-scripts':''} srcDoc={files['index.html']} width={s.device} height={700} style={{display:'block',border:'1px solid var(--color-line)'}}/></div>:<p role="alert">Core가 선택을 거부했습니다. 내보내기는 제공되지 않습니다.</p>}
 </section>;
 const inspector=files?<><h3 className={styles.ctlTitle}>정확한 현재 출력</h3><LayoutPartExport files={files}/><p className={styles.meta}>등록 부품의 견본이며 전체 페이지나 사용자의 임의 HTML을 조립하지 않습니다.</p><h3 className={styles.ctlTitle}>재현 요청</h3><pre data-testid="layout-part-replay" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{files['request.json']}</pre></>:<p>Core 오류 · 파일 없음</p>;
 return <StudioWorkspace id="layout-parts-studio" controlLabel="배치 부품 선택" controls={controls} preview={preview} inspector={inspector} initialInspectorOpen/>;
}
