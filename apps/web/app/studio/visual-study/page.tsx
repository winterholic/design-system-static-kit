import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {Thumb} from '@/features/explore/Thumb';
import {VISUAL_STUDY_PRESETS,visualStudySelection,visualStudyHref,visualStudyRenderHref} from '@/features/platform/visual-study-selection.mjs';
import {visualStudyFor} from '@/features/platform/visual-study.server';
import styles from '@/features/platform/visual-study.module.css';
export const metadata={title:'시각 언어 비교 | Studio',description:'동일 콘텐츠·색·서체의 시각 패밀리 비교'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function VisualStudy({searchParams}:Props){
 const sp=await searchParams;
 const q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const s=visualStudySelection(q);
 const left=s?VISUAL_STUDY_PRESETS.find(p=>p.id===s.left):null,right=s?VISUAL_STUDY_PRESETS.find(p=>p.id===s.right):null;
 const l=s?visualStudyFor(s.left,s.mode):null,r=s?visualStudyFor(s.right,s.mode):null;
 const pair=l?.ok&&s?l.value.comparison.find(x=>x.id===s.right):null;
 return <PageShell eyebrow="Studio · 시각 언어 연구" title="시각 패밀리 비교" lead="같은 콘텐츠와 등록 색·서체를 고정하고 형태·밀도·위계·배치를 비교합니다. 후보는 정식 카탈로그에 아직 등록되지 않았습니다.">
  <nav aria-label="Studio 작업 방식"><Link href="/studio/assemble" prefetch={false}>일반 디자인 조립</Link> · <Link href="/studio/expression" prefetch={false}>창작·전문 시각화</Link></nav>
  {!s||!left||!right?<p role="alert">서로 다른 두 시각 언어와 올바른 모드·폭을 선택하세요. <Link href="/studio/visual-study">초기화</Link></p>:<>
   <form action="/studio/visual-study" method="get" className={styles.controls}>
    <label>왼쪽 시각 언어<select name="left" defaultValue={s.left}>{VISUAL_STUDY_PRESETS.map(p=><option value={p.id} key={p.id}>{p.label} · {p.status==='candidate'?'후보':'등록'}</option>)}</select></label>
    <label>오른쪽 시각 언어<select name="right" defaultValue={s.right}>{VISUAL_STUDY_PRESETS.map(p=><option value={p.id} key={p.id}>{p.label} · {p.status==='candidate'?'후보':'등록'}</option>)}</select></label>
    <label>색 모드<select name="mode" defaultValue={s.mode}><option value="light">라이트</option><option value="dark">다크</option></select></label>
    <label>미리보기 폭<select name="device" defaultValue={String(s.device)}><option value="1280">1280</option><option value="390">390</option></select></label>
    <button type="submit">비교 적용</button><Link href={visualStudyHref({...s,left:s.right,right:s.left})} prefetch={false}>좌우 교체</Link>
   </form>
   <section className={styles.evidence} aria-label="비교 결과" data-testid="visual-study-result">
    <h2>형태 차이 근거</h2>{pair?<><p>{pair.values}개 값 · {pair.categories.length}개 범주 · {pair.meetsFloor?'기존 차별성 기준 충족':'기존 차별성 기준 미충족'}</p><p>{pair.categories.join(' · ')}</p></>:<p>조립 실패로 비교할 수 없습니다.</p>}
    <p>색 이름만 다른 값은 제외합니다. 이 수치는 미감이나 실제 디자인 승인을 의미하지 않습니다.</p>
   </section>
   <div className={styles.previews}>
    {([{p:left,result:l},{p:right,result:r}]).map(({p,result},i)=><section className={styles.preview} key={p.id} data-testid={'visual-study-side-'+i}>
      <header><h2>{p.label}</h2><p>{p.status==='candidate'?'검증 후보':'정식 등록'} · {p.summary}</p></header>
      {result?.ok?<><Thumb src={visualStudyRenderHref(p.id,s.mode)} title={p.label+' 실제 미리보기'} width={s.device} height={s.device===390?1200:1050} interactive retainOnScroll/>
       <div className={styles.links}><a href={visualStudyRenderHref(p.id,s.mode)} target="_blank" rel="noreferrer">전체 화면 열기</a><a href={visualStudyRenderHref(p.id,s.mode,'standalone',true)}>HTML</a><a href={visualStudyRenderHref(p.id,s.mode,'envelope',true)}>재생 JSON</a><a href={visualStudyRenderHref(p.id,s.mode,'report',true)}>차이 보고서</a></div></>:<p role="alert">Core 조립 실패: {result?.errors.map(e=>e.code+': '+e.message).join(' / ')}</p>}
    </section>)}
   </div>
   {r?.ok&&<details className={styles.evidence}><summary>오른쪽 시각 언어의 전체 차이 ({r.value.comparison.length}개 상대)</summary><div className={styles.table}><table><thead><tr><th scope="col">상대 패밀리</th><th scope="col">값</th><th scope="col">범주</th><th scope="col">기준</th></tr></thead><tbody>{r.value.comparison.map(x=><tr key={x.id}><th scope="row">{VISUAL_STUDY_PRESETS.find(p=>p.id===x.id)?.label??x.id}</th><td>{x.values}</td><td>{x.categories.length}</td><td>{x.meetsFloor?'충족':'미충족'}</td></tr>)}</tbody></table></div></details>}
  </>}
 </PageShell>;
}
