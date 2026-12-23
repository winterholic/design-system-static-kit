import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {WorkspaceBoardPreview} from '@/features/platform/WorkspaceBoardPreview';
import {WorkspaceLibraryPreview} from '@/features/platform/WorkspaceLibraryPreview';
import {listWorkspaceSpecimens,WORKSPACE_SPECIMENS,WORKSPACE_DOMAINS,WORKSPACE_BOARDS} from '@winterholic/design-system-static-kit/service';
import {readWorkspaceLibrary,workspaceLibraryHref,boardHref,specimenHref,moveBoardItem} from '@/features/platform/workspace-library-state.mjs';
import {specimenFor,boardFor} from '@/features/platform/workspace-library.server';
import styles from '@/features/platform/workspace-library.module.css';
export const metadata={title:'전문 디자인 백과사전 | Studio',description:'도메인별 실제 견본 탐색 및 전문 작업 공간 보드'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
const relationLabel={ 'task-candidate':'과업 견본 후보','related-only':'참고용 · 직접 과업 미완료',gap:'직접 연결 없음'} as Record<string,string>;
export default async function WorkspaceLibrary({searchParams}:Props){
 const sp=await searchParams,q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const s=readWorkspaceLibrary(q);
 if(!s)return <PageShell eyebrow="Studio" title="전문 디자인 백과사전"><p role="alert">잘못된 탐색 또는 보드 요청입니다. <Link href="/studio/library">초기화</Link></p></PageShell>;
 const data=listWorkspaceSpecimens({q:s.q,group:s.group,domain:s.domain});
 if(!data.ok)return <PageShell eyebrow="Studio" title="전문 디자인 백과사전"><p role="alert">검색을 처리하지 못했습니다.</p></PageShell>;
 const domain=WORKSPACE_DOMAINS.find(d=>d.id===s.domain),selected=WORKSPACE_SPECIMENS.find(p=>p.id===s.preview);
 const preview=selected?specimenFor(selected.id,s.mode,s.version):null;
 const board=s.items.length>=2?boardFor(s.mode,s.layout,s.items,s.version):null;
 return <PageShell eyebrow="Library · Studio" title="전문 디자인 백과사전" lead="도메인의 실제 과업에서 출발해 기존 견본을 탐색하고 선택한 전문 작업 공간을 하나의 보드로 검토합니다. 합성 후보이며 전체 도메인 구현을 뜻하지 않습니다.">
  <nav aria-label="디자인 탐색 흐름" className={styles.links}><Link href="/explore" prefetch={false}>완성 디자인 전시</Link><Link href="/materials" prefetch={false}>등록 재료</Link><Link href="/studio/visual-study" prefetch={false}>시각 언어 비교</Link><Link href="/studio/assemble" prefetch={false}>범용 페이지 조립</Link><Link href="/studio/external-study" prefetch={false}>외부 재료 연구</Link><Link href="/studio/native-study" prefetch={false}>독립 재료 연구</Link><Link href="/studio/study-compare" prefetch={false}>재료 비교</Link></nav>
  <form method="get" action="/studio/library" role="search" aria-label="전문 견본 탐색" className={styles.controls}>
   <div className={styles.field}><label htmlFor="workspace-filter-q">검색</label><input id="workspace-filter-q" type="search" name="q" defaultValue={s.q} maxLength={80} placeholder="과업 또는 견본"/></div>
   <div className={styles.field}><label htmlFor="workspace-filter-group">표현군</label><select id="workspace-filter-group" name="group" defaultValue={s.group}><option value="">전체</option>{data.value.groups.map((g:{id:string;label:string})=><option value={g.id} key={g.id}>{g.label}</option>)}</select></div>
   <div className={styles.field}><label htmlFor="workspace-filter-domain">도메인</label><select id="workspace-filter-domain" name="domain" defaultValue={s.domain}><option value="">전체</option>{WORKSPACE_DOMAINS.map(d=><option value={d.id} key={d.id}>{d.id} · {d.label}</option>)}</select></div>
   {s.version===2&&<input type="hidden" name="version" value="2"/>}<input type="hidden" name="mode" value={s.mode}/><input type="hidden" name="layout" value={s.layout}/>{s.items.map(id=><input type="hidden" name="item" value={id} key={id}/>)}
   <button type="submit">검색 적용</button><Link href={workspaceLibraryHref({...s,q:'',group:'',domain:'',preview:''})}>필터 초기화</Link>
  </form>
  <nav aria-label="전문 견본 렌더링 버전" className={styles.links}><Link href={workspaceLibraryHref({...s,version:1})} prefetch={false} aria-current={s.version!==2?'true':undefined}>기존 견본</Link><Link href={workspaceLibraryHref({...s,version:2})} prefetch={false} aria-current={s.version===2?'true':undefined}>가독성 개선 견본</Link></nav>
  {domain&&<section className={styles.evidence}><h2>{domain.id} · {domain.label}</h2><p>{relationLabel[domain.relation]} · {domain.task}</p><p>필요 재료: {domain.materials}</p><p>반례: {domain.edge}</p>{domain.legacyPath&&<Link href={domain.legacyPath} prefetch={false}>기존 작업 공간 경로</Link>}</section>}
  {selected&&<section className={styles.preview} aria-label="선택한 전문 견본" data-testid="workspace-library-preview"><header><h2>{selected.label}</h2><p>{selected.description}</p><Link href={workspaceLibraryHref({...s,preview:''})} prefetch={false}>미리보기 닫기</Link></header>
   {preview?.ok?<><div className={styles.previewMeta}><p className={styles.muted}>{s.version===2?'가독성 개선 견본 · v2':'기존 견본 · v1'} · {s.mode==='dark'?'다크':'라이트'}</p><Link href={workspaceLibraryHref({...s,mode:s.mode==='dark'?'light':'dark'})} prefetch={false}>{s.mode==='dark'?'라이트':'다크'} 미리보기</Link></div><WorkspaceLibraryPreview src={specimenHref(selected.id,s.mode,'standalone',false,s.version)} title={selected.label+' 실제 미리보기'}/><div className={styles.previewExports} aria-label="견본 내보내기"><a href={specimenHref(selected.id,s.mode,'standalone',false,s.version)} target="_blank" rel="noreferrer">실제 HTML 열기</a><a href={specimenHref(selected.id,s.mode,'standalone',true,s.version)}>HTML</a><a href={specimenHref(selected.id,s.mode,'envelope',true,s.version)}>재생 JSON</a><a href={specimenHref(selected.id,s.mode,'manifest',true,s.version)}>기반 Blueprint 및 기록</a></div><p className={styles.muted}>내보내기는 선택한 원본 견본입니다. 미리보기에서 편집한 로컬 초안은 견본 내부의 기록 JSON에서 별도로 복사할 수 있습니다.</p></>:<p role="alert">Core 조립 실패: {preview&&!preview.ok?preview.errors.map(e=>e.code).join(', '):'확인 필요'}</p>}
  </section>}
  {board?.ok&&<WorkspaceBoardPreview src={boardHref(s)} count={s.items.length} layout={s.layout} mode={s.mode} version={s.version??1}/>}
  <nav aria-label="견본과 보드 이동" className={styles.jumpLinks}><a href="#workspace-catalog">견본 목록으로</a><a href="#workspace-board-tray">조립 보드 ({s.items.length}/3)로</a>{board?.ok&&<a href="#workspace-board-review">보드 미리보기로</a>}</nav>
  <div className={styles.workspace}>
   <section id="workspace-catalog" aria-label="전문 견본 목록"><h2>전문 견본 <span className={styles.muted}>{data.value.items.length} / {WORKSPACE_SPECIMENS.length}</span></h2><p className={styles.muted}>목록은 메타데이터만 읽습니다. 미리보기는 선택한 견본만 조립합니다.</p>
    <ul className={styles.catalog} data-testid="workspace-library-list">{data.value.items.map((p:typeof WORKSPACE_SPECIMENS[number])=><li key={p.id}><div><small>{p.groupLabel}</small><h3>{p.label}</h3><p>{p.description}</p></div><div className={styles.links}><Link href={workspaceLibraryHref({...s,preview:p.id})} prefetch={false} aria-current={s.preview===p.id?'true':undefined}>미리보기</Link><Link href={p.studio+'?'+new URLSearchParams({preset:p.preset,mode:s.mode})} prefetch={false}>전문 Studio</Link>{s.items.includes(p.id)?<Link href={workspaceLibraryHref({...s,items:s.items.filter(id=>id!==p.id)})} prefetch={false}>보드에서 제거</Link>:s.items.length<3?<Link href={workspaceLibraryHref({...s,items:[...s.items,p.id]})} prefetch={false} aria-label={p.label+' 보드에 추가'}>보드에 추가</Link>:<span className={styles.muted}>보드 최대 3개</span>}</div></li>)}</ul>
    {!data.value.items.length&&<p role="status">조건에 맞는 전문 견본이 없습니다. 도메인에 직접 연결되지 않은 과업은 완료로 표시하지 않습니다.</p>}
   </section>
   <aside id="workspace-board-tray" className={styles.tray} aria-label="보드 조립"><h2>조립 보드 ({s.items.length}/3)</h2><p className={styles.muted}>서로 독립된 문서 2~3개 · 상태 연동 없음</p>
    <ol data-testid="workspace-board-items">{s.items.map((id,i)=><li key={id}><strong>{WORKSPACE_SPECIMENS.find(p=>p.id===id)?.label}</strong><div className={styles.links}>{i>0&&<Link href={workspaceLibraryHref({...s,items:moveBoardItem(s.items,i,-1)})} prefetch={false}>위로</Link>}{i<s.items.length-1&&<Link href={workspaceLibraryHref({...s,items:moveBoardItem(s.items,i,1)})} prefetch={false}>아래로</Link>}<Link href={workspaceLibraryHref({...s,items:s.items.filter(x=>x!==id)})} prefetch={false}>제거</Link></div></li>)}</ol>
    <div className={styles.links}><Link href={workspaceLibraryHref({...s,mode:s.mode==='dark'?'light':'dark'})} prefetch={false}>{s.mode==='dark'?'라이트':'다크'}로 변경</Link><Link href={workspaceLibraryHref({...s,layout:s.layout==='columns'?'stack':'columns'})} prefetch={false}>{s.layout==='columns'?'세로 배치':'나란히 배치'}</Link><Link href={workspaceLibraryHref({...s,items:[]})} prefetch={false}>보드 비우기</Link></div>
    <h3>과업별 보드 견본</h3><ul className={styles.presets}>{WORKSPACE_BOARDS.map(p=><li key={p.id}><Link href={workspaceLibraryHref({...s,items:[...p.items],preview:''})} prefetch={false}>{p.label}</Link><p>{p.description}</p></li>)}</ul>
    {board?.ok?<div className={styles.exports}><a href="#workspace-board-review">이 페이지에서 보드 검토</a><a href={boardHref(s)} target="_blank" rel="noreferrer">실제 보드 열기</a><a href={boardHref(s,'standalone',true)}>보드 HTML</a><a href={boardHref(s,'envelope',true)}>보드 재생 JSON</a><a href={boardHref(s,'manifest',true)}>패널 기록</a></div>:board?<p role="alert">보드 조립 실패: {board.errors.map(e=>e.code).join(', ')}</p>:<p>견본을 2개 이상 선택하면 내보내기가 열립니다.</p>}
   </aside>
  </div>
  <details className={styles.evidence}><summary>40개 도메인 과업 및 갭</summary><ul className={styles.domains}>{WORKSPACE_DOMAINS.map(d=><li key={d.id}><Link href={workspaceLibraryHref({...s,domain:d.id,q:'',group:'',preview:''})} prefetch={false}>{d.id} · {d.label}</Link><small>{relationLabel[d.relation]}</small><p>{d.task}</p></li>)}</ul></details>
 </PageShell>;
}
