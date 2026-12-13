import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {NATIVE_STUDY_CATALOG,assembleNativeStudy} from '@winterholic/design-system-static-kit/service';
import {NativeStudyEditor} from '@/features/platform/NativeStudyEditor';
import styles from '@/features/platform/visual-study.module.css';
export const metadata={title:'독립 재료 연구 | Studio',description:'독립 구현 컨트롤·모션·크리에이티브 견본'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function NativeStudyPage({searchParams}:Props){
 const sp=await searchParams,preset=sp.preset??'',mode=sp.mode??'light',group=sp.group??'',q=sp.q??'';
 const valid=Object.keys(sp).every(k=>['preset','mode','group','q'].includes(k))&&typeof preset==='string'&&typeof mode==='string'&&['light','dark'].includes(mode)&&typeof group==='string'&&['','control','motion','creative','composition'].includes(group)&&typeof q==='string'&&q.length<=80&&(!preset||NATIVE_STUDY_CATALOG.some(x=>x.id===preset));
 if(!valid)return <PageShell eyebrow="Studio · Native" title="독립 재료 연구"><p role="alert">잘못된 요청입니다. <Link href="/studio/native-study">초기화</Link></p></PageShell>;
 const rows=NATIVE_STUDY_CATALOG.filter(x=>(!group||x.group===group)&&(!q||[x.id,x.label].join(' ').toLowerCase().includes(q.toLowerCase())));
 const result=preset?assembleNativeStudy({version:1,preset,mode}):null;
 return <PageShell eyebrow="Studio · Native" title="독립 재료 연구" lead="독립 구현 후보 9종과 조합 견본 1종. 정식 등록 전 격리 연구입니다."><nav className={styles.links}><Link href="/studio/library" prefetch={false}>전문 디자인 백과사전</Link><Link href="/studio/external-study" prefetch={false}>외부 재료 연구</Link></nav>
 <form action="/studio/native-study" method="get" className={styles.controls}><label>검색<input name="q" defaultValue={q} maxLength={80}/></label><label>분류<select name="group" defaultValue={group}><option value="">전체</option><option value="control">Control</option><option value="motion">Motion</option><option value="creative">Creative</option><option value="composition">Composition</option></select></label><label>색 모드<select name="mode" defaultValue={mode}><option value="light">라이트</option><option value="dark">다크</option></select></label><button type="submit">검색 적용</button></form>
 <ul data-testid="native-study-catalog">{rows.map(x=><li key={x.id}><Link prefetch={false} href={'/studio/native-study?'+new URLSearchParams({preset:x.id,mode,group,q})}>{x.label} · {x.id}</Link></li>)}</ul>
 {result?.ok?<NativeStudyEditor key={String(preset)+':'+String(mode)} initial={result.value}/>:result?<p role="alert">조립 실패</p>:<p>재료를 선택하면 해당 견본만 조립합니다.</p>}</PageShell>;
}
