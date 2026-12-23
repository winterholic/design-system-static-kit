import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {catalogDetailView} from '@/features/components/material-detail.mjs';
import {layoutChoices,layoutStudioSelection,layoutStudioHref,layoutStudioResult} from '@/features/platform/layout-studio.mjs';
import styles from '@/features/platform/platform.module.css';
export const metadata={title:'레이아웃 작업대 | Studio',description:'등록 레이아웃의 실제 슬롯 조립, 밀도, 표시 모드 및 원본 내보내기'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function LayoutStudio({searchParams}:Props){
 const raw=await searchParams;
 const query=new URLSearchParams(Object.entries(raw).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const s=layoutStudioSelection(query);
 return <PageShell eyebrow="Studio · 배치 재료" title="레이아웃 작업대" lead="등록된 배치 재료의 실제 슬롯 조립을 비교하고 원본 파일을 내보냅니다. 전체 페이지 Blueprint와는 별도의 레이아웃 견본입니다.">
  <nav aria-label="Studio 탐색"><Link href="/studio/assemble" prefetch={false}>범용 페이지 조립</Link> · <Link href="/studio/workspaces" prefetch={false}>전문 작업 공간</Link></nav>
  {s?<LayoutResult selection={s}/>:<section role="alert" data-testid="layout-studio-invalid"><p>지원하지 않는 레이아웃 또는 선택입니다.</p><Link href="/studio/layouts">기본 견본으로</Link></section>}
 </PageShell>;
}
function LayoutResult({selection:s}:{selection:NonNullable<ReturnType<typeof layoutStudioSelection>>}){
 const view=catalogDetailView(s.id);
 if(!view)return <p role="alert" data-testid="layout-studio-invalid">등록되지 않은 레이아웃입니다.</p>;
 const r=layoutStudioResult(s);
 const choices=layoutChoices();
 const densities=view.playground.axes.density as {value:string;label:string;ok:boolean;reason?:string}[];
 const controls=<>
  <form action="/studio/layouts" method="get">
   <label htmlFor="layout-studio-choice">레이아웃 ({choices.length}개)</label>
   <select id="layout-studio-choice" name="layout" defaultValue={s.id}>{choices.map(row=><option key={row.type} value={row.type}>{row.label}</option>)}</select>
   <input type="hidden" name="mode" value={s.mode}/><input type="hidden" name="device" value={s.device}/>
   <button type="submit">레이아웃 선택</button>
  </form>
  <h3 className={styles.ctlTitle}>밀도</h3>
  <ul className={styles.chips}>{densities.map(d=><li key={d.value}>{d.ok?<Link prefetch={false} href={layoutStudioHref({...s,density:d.value})} aria-current={s.density===d.value?'true':undefined}>{d.label}</Link>:<span aria-disabled="true" title={d.reason}>{d.label} · 미지원</span>}</li>)}</ul>
  <h3 className={styles.ctlTitle}>표시 모드</h3>
  <ul className={styles.chips}>{['light','dark'].map(mode=><li key={mode}><Link prefetch={false} href={layoutStudioHref({...s,mode})} aria-current={s.mode===mode?'true':undefined}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
  <Link prefetch={false} href={'/components/'+encodeURIComponent(s.id)}>레이아웃 상세 및 관계 보기</Link>
 </>;
 const preview=<section data-testid="layout-studio-result" data-layout={s.id} data-mode={s.mode} data-density={s.density}>
  <h2 className="section-title">{view.label}</h2>
  <ul className={styles.chips} aria-label="화면 폭">{[1280,390].map(device=><li key={device}><Link prefetch={false} href={layoutStudioHref({...s,device})} aria-current={s.device===device?'true':undefined}>{device===1280?'데스크톱 1280':'모바일 390'}</Link></li>)}</ul>
  {r.ok?<><div style={{maxWidth:'100%',overflowX:'auto'}}><iframe title={view.label+' 실제 레이아웃'} sandbox="" src={r.renderUrl} width={s.device} height={s.device===390?844:800} style={{display:'block',border:'1px solid var(--kit-border, #888)'}}/></div><p className={styles.meta}>작업대보다 넓은 화면은 내부 가로 스크롤로 확인합니다.</p><a data-testid="layout-studio-html" href={r.renderUrl} target="_blank" rel="noreferrer">실제 HTML 열기</a></>:<p role="alert" data-testid="layout-studio-refused">{r.reason}</p>}
 </section>;
 const inspector=r.ok?<><p>선택한 레이아웃과 동일한 상세 재료 출력입니다. 임의 CSS를 추가하지 않습니다.</p><a data-testid="layout-studio-export" href={r.exportUrl} download="layout-files.json">HTML·CSS·토큰·견본 Blueprint 묶음 (JSON)</a><h3 className={styles.ctlTitle}>실제 슬롯 채움</h3><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{r.files['blueprint.json']}</pre></>:<p>Core 거부: 내보내기를 제공하지 않습니다.</p>;
 return <StudioWorkspace id="layout-studio" controlLabel="배치 재료 선택" controls={controls} preview={preview} inspector={inspector}/>;
}
