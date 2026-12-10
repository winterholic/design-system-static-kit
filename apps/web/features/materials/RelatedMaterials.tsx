import Link from 'next/link';
import {material, recommend} from '@/features/platform/platform.server';
import {RELATED_LIMIT, RELATED_LABELS, relatedKind, relationAnchors, relatedMaterialHref} from './related-materials.mjs';
import styles from './materials.module.css';

type Kind=keyof typeof RELATED_LABELS;
/** Server-only view. Only the requested kind is read; no speculative compilation or new cache. */
export function RelatedMaterials({kinds,active,selected,context,domainContext,styleContext,mode,hrefFor,applyHrefFor}:{kinds:Kind[];active:string|null;selected:string[];context?:string;domainContext?:string;styleContext?:string;mode:'light'|'dark';hrefFor:(kind:string)=>string;applyHrefFor?:(id:string)=>string|null}) {
  const kind=relatedKind(active,kinds) as Kind|null;
  const anchors=kind?relationAnchors(selected,kind):selected;
  const request=kind?{kind,selected:anchors,...(context?{context}:{}),...(domainContext?{domainContext}:{}),...(styleContext?{styleContext}:{}),mode,...(kind==='type-system'?{fit:true}:{})}:null;
  const result=request?recommend(request):null;
  return <section className={styles.relatedPanel} data-testid="related-materials" aria-label="관련 재료 탐색" data-core-request={request?JSON.stringify(request):undefined}>
    <h3>관련 재료 탐색</h3><p>현재 선택과 맥락에 대한 Core 추천입니다. 전체 조립 검증이나 미감 보증은 아닙니다.</p>
    <nav className={styles.relatedNav} aria-label="관련 재료 종류">{kinds.map(k=><Link key={k} href={hrefFor(k)} prefetch={false} scroll={false} aria-current={kind===k?'true':undefined}>{RELATED_LABELS[k]}</Link>)}{kind?<Link href={hrefFor('')} prefetch={false} scroll={false}>닫기</Link>:null}</nav>
    {result && !result.ok?<p role="alert">{result.errors.map(error=>error.message).join(' · ')}</p>:null}
    {result?.ok?<>
      <p role="status">{context??'전체'} · {mode==='dark'?'다크':'라이트'} · 후보 {result.value.ranked.length}개 · 거부 {result.value.blocked.length}개 · 상위 {Math.min(RELATED_LIMIT,result.value.ranked.length)}개 표시</p>
      <ol className={styles.relatedRows} data-testid="related-ranked">{result.value.ranked.slice(0,RELATED_LIMIT).map((row,index)=>{const href=relatedMaterialHref(row.id,mode);const apply=applyHrefFor?.(row.id);return <li key={row.id} data-material-id={row.id} data-score={row.score}><strong>{index+1}. {material(row.id)?.label??row.id}</strong><small>Core 점수 {row.score}</small><small>{row.reasons.map(reason=>reason.reason).filter(Boolean).join(' · ')||'등록된 선호 근거 없음'}</small>{href?<Link href={href} prefetch={false}>재료 살펴보기</Link>:null}{apply?<Link href={apply} prefetch={false}>Studio에서 조합 시험</Link>:null}</li>;})}</ol>
      {result.value.blocked.length?<details data-testid="related-blocked"><summary>거부 사유 {result.value.blocked.length}개 (최대 {RELATED_LIMIT}개 표시)</summary><ul className={styles.relatedRows}>{result.value.blocked.slice(0,RELATED_LIMIT).map((row,index)=><li key={row.id??index} data-material-id={row.id??undefined}><strong>{row.id?material(row.id)?.label??row.id:'후보 없음'}</strong>{row.blocked.map((reason,i)=><small key={i}>{reason.code} · {reason.reason}</small>)}</li>)}</ul></details>:null}
    </>:null}
  </section>;
}
