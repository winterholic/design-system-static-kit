import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {listNativeStudies,NATIVE_STUDY_PRESETS} from '@winterholic/design-system-static-kit/service';
import {nativeStudyFor} from '@/features/platform/native-study.server';
import {NATIVE_REGISTERED_BASES} from '@/features/platform/study-compare-state.mjs';
import {RegisteredExtensionAnchors} from '@/features/platform/RegisteredExtensionAnchors';
import {NativeStudyEditor} from '@/features/platform/NativeStudyEditor';
import type {Envelope} from '@/features/platform/types';
import styles from '@/features/platform/visual-study.module.css';
export const metadata={title:'독립 재료 연구 | Studio',description:'실제 독립 컨트롤·모션·크리에이티브 조립 후보'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
type Study={id:string;group:string;label:string;kind:string;status:string};
export default async function NativeStudyPage({searchParams}:Props){
 const sp=await searchParams,preset=typeof sp.preset==='string'?sp.preset:'',mode=sp.mode==='dark'?'dark':'light',group=typeof sp.group==='string'?sp.group:'',q=typeof sp.q==='string'?sp.q:'',basis=typeof sp.basis==='string'?sp.basis:'';
 const valid=Object.keys(sp).every(k=>['preset','mode','group','q','basis'].includes(k)&&typeof sp[k]==='string')&&(sp.mode===undefined||['light','dark'].includes(String(sp.mode)))&&(!preset||NATIVE_STUDY_PRESETS.includes(preset))&&(!basis||(basis==='registered'&&NATIVE_REGISTERED_BASES.includes(preset)));
 const list=valid?listNativeStudies({...(group?{group}:{}),...(q?{q}:{})}) as Envelope<{items:Study[]}>:null;
 const result=valid&&list?.ok&&preset?nativeStudyFor(preset,mode,basis):null;
 return <PageShell eyebrow="Studio · Native Study" title="독립 재료 연구" lead="기존 재료와 독립적으로 구현한 실제 조립 후보입니다. 정식 등록이나 외부 라이선스 승인은 아닙니다.">
 <nav className={styles.links}><Link href="/studio/external-study">외부 재료 연구</Link><Link href="/studio/study-compare" prefetch={false}>재료 비교</Link><Link href="/studio/assemble">일반 조립</Link></nav>
 <form method="get" action="/studio/native-study" className={styles.controls}><label>검색<input name="q" defaultValue={q} maxLength={80}/></label><label>그룹<select name="group" defaultValue={group}><option value="">전체</option><option value="control">컨트롤</option><option value="motion">모션</option><option value="creative">크리에이티브</option><option value="composition">복합 조합</option></select></label><label>색 모드<select name="mode" defaultValue={mode}><option value="light">라이트</option><option value="dark">다크</option></select></label><button type="submit">검색 적용</button></form>
 {!list?.ok?<p role="alert">잘못된 검색 또는 선택입니다.</p>:<ul data-testid="native-study-catalog">{(list.value.items as Study[]).map(item=><li key={item.id}><Link prefetch={false} href={'/studio/native-study?'+new URLSearchParams({preset:item.id,mode,...(group?{group}:{}),...(q?{q}:{})})}>{item.label} · {item.id}</Link> ({item.kind==='composition'?'조합':'후보'})</li>)}</ul>}
 {result?.ok?<><RegisteredExtensionAnchors candidateKey={'native:'+preset} mode={mode}/><NativeStudyEditor key={preset+mode+basis} initial={result.value}/></>:result?<p role="alert">조립 실패</p>:<p>후보 하나를 선택하면 실제 조립합니다. 목록에서는 조립하지 않습니다.</p>}
 </PageShell>;
}
