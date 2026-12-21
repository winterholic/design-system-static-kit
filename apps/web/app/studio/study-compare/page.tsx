import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {nativeStudyFor} from '@/features/platform/native-study.server';
import {externalStudyFor} from '@/features/platform/external-study.server';
import {COMPARISON_CATALOG,comparisonRecord,readStudyComparison,comparisonHref,supportsRegisteredBasis} from '@/features/platform/study-compare-state.mjs';
import {RegisteredExtensionAnchors} from '@/features/platform/RegisteredExtensionAnchors';
import type {Envelope} from '@/features/platform/types';
import styles from './study-compare.module.css';
export const metadata={title:'재료 비교 | Studio',description:'독립 구현 및 외부 연구 재료의 실제 Core 견본 비교'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
type RecordValue=(typeof COMPARISON_CATALOG)[number];
type Value={standalone:string};
function Preview({record,mode,basis,result,side}:{record:RecordValue;mode:string;basis?:string;result:Envelope<Value>;side:string}){
 const href=record.kind==='native'?'/studio/native-study?':'/studio/external-study?';
 return <article className={styles.panel} data-testid={'study-compare-panel-'+side}><h2>{record.label}</h2><p>{record.kind==='native'?'독립 구현':'외부 연구'} · {record.rights==='independent'?'독립 후보':record.rights} · {mode} · {basis==='registered'?'등록 재료 기반 확장':'독립 견본'} · 정식 편입 전</p>
 {result.ok?<iframe title={side+' · '+record.label+' · '+mode} srcDoc={result.value.standalone} sandbox="allow-scripts" className={styles.frame}/>:<p role="alert">Core 조립 실패: {result.errors.map(x=>x.code).join(', ')}</p>}
 {result.ok&&<RegisteredExtensionAnchors candidateKey={record.key} mode={mode}/>}
 <Link prefetch={false} href={href+new URLSearchParams({preset:record.preset,mode,...(basis?{basis}:{})})}>원본 Studio에서 편집</Link></article>;
}
export default async function StudyCompare({searchParams}:Props){
 const sp=await searchParams,q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]),s=readStudyComparison(q);
 const render=(r:RecordValue,mode:string,basis?:string):Envelope<Value>=>r.kind==='native'?nativeStudyFor(r.preset,mode,basis):externalStudyFor(r.preset,mode,basis);
 // The same preset/mode on both sides needs only one compile. No hidden pre-render.
 const left=s?.a?comparisonRecord(s.a):undefined,right=s?.b?comparisonRecord(s.b):undefined;
 const first=left&&s?render(left,s.modeA,s.basisA):null,second=right&&s?(left?.key===right.key&&s.modeA===s.modeB&&s.basisA===s.basisB&&first?first:render(right,s.modeB,s.basisB)):null;
 return <PageShell eyebrow="Studio · Comparison" title="재료 비교" lead="외부 연구와 독립 구현 견본을 선택해 실제 Core 결과를 나란히 비교합니다. 서로 독립된 문서이며 정식 카탈로그 편입이나 동일 과업의 성능 인증을 뜻하지 않습니다.">
 <nav aria-label="재료 탐색" className={styles.links}><Link href="/studio/library" prefetch={false}>전문 디자인 백과사전</Link><Link href="/studio/external-study" prefetch={false}>외부 재료 연구</Link><Link href="/studio/native-study" prefetch={false}>독립 재료 연구</Link></nav>
 {!s?<p role="alert" data-testid="study-compare-invalid">잘못된 비교 요청입니다. <Link href="/studio/study-compare">초기화</Link></p>:<>
 <form method="get" action="/studio/study-compare" className={styles.controls}>
 {(['A','B'] as const).map(side=><fieldset key={side}><legend>{side} 견본</legend><label><span id={'compare-material-label-'+side}>재료 {side}</span><select aria-labelledby={'compare-material-label-'+side} name={side.toLowerCase()} defaultValue={side==='A'?s.a:s.b}><option value="">선택하지 않음</option>{(['external','native'] as const).map(kind=><optgroup key={kind} label={kind==='external'?'외부 연구':'독립 구현'}>{COMPARISON_CATALOG.filter(x=>x.kind===kind).map(x=><option key={x.key} value={x.key}>{x.label}{supportsRegisteredBasis(x.key)?' · 기반 비교 가능':''}</option>)}</optgroup>)}</select></label><label><span id={'compare-mode-label-'+side}>색 모드 {side}</span><select aria-labelledby={'compare-mode-label-'+side} name={'mode'+side} defaultValue={side==='A'?s.modeA:s.modeB}><option value="light">라이트</option><option value="dark">다크</option></select></label><label>조립 기반 {side}<select aria-label={'조립 기반 '+side} name={'basis'+side} defaultValue={(side==='A'?s.basisA:s.basisB)??''}><option value="">기존 독립 견본</option><option value="registered">등록 재료 기반 확장</option></select></label></fieldset>)}
 <div className={styles.links}><small>‘기반 비교 가능’으로 표시된 재료만 등록 기반을 선택할 수 있습니다.</small><button type="submit">비교 적용</button><Link href={comparisonHref({a:s.b,b:s.a,modeA:s.modeB,modeB:s.modeA,basisA:s.basisB,basisB:s.basisA})} prefetch={false}>좌우 교환</Link><Link href="/studio/study-compare" prefetch={false}>비교 초기화</Link></div></form>
 <p role="status">{Number(Boolean(left))+Number(Boolean(right))}/2 선택 · {COMPARISON_CATALOG.length}개 후보 · 선택된 견본만 실행</p>
 <div className={styles.panels}>{left&&first&&<Preview record={left} mode={s.modeA} basis={s.basisA} result={first} side="A"/>}{right&&second&&<Preview record={right} mode={s.modeB} basis={s.basisB} result={second} side="B"/>}</div>
 {!left&&!right&&<p data-testid="study-compare-empty">두 견본을 선택하세요. 같은 재료의 라이트·다크 비교도 가능합니다.</p>}
 </>}
 </PageShell>;
}
