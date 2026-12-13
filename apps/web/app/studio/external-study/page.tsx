import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {Thumb} from '@/features/explore/Thumb';
import {EXTERNAL_STUDY_PRESETS} from '@winterholic/design-system-static-kit/service';
import {readExternalStudy,externalStudyHref,STUDY_LABELS} from '@/features/platform/external-study-state.mjs';
import {externalStudyFor} from '@/features/platform/external-study.server';
import styles from '@/features/platform/visual-study.module.css';
export const metadata={title:'외부 재료 연구 | Studio',description:'외부 오픈소스 재료의 조립 견본과 출처 검토'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function ExternalStudyPage({searchParams}:Props){
 const sp=await searchParams,q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]),s=readExternalStudy(q);
 const result=s?.preset?externalStudyFor(s.preset,s.mode):null;
 return <PageShell eyebrow="Studio · EXT" title="외부 재료 연구" lead="오픈소스에서 도입한 실제 조립 후보입니다. 정식 재료 등록과 미감·성능 승인은 별도입니다.">
 <nav className={styles.links} aria-label="Studio 탐색"><Link href="/studio/native-study" prefetch={false}>독립 재료 연구</Link><Link href="/studio/library" prefetch={false}>전문 디자인 백과사전</Link><Link href="/studio/assemble" prefetch={false}>일반 디자인 조립</Link></nav>
 {!s?<p role="alert">잘못된 선택입니다. <Link href="/studio/external-study">초기화</Link></p>:<>
 <form action="/studio/external-study" method="get" className={styles.controls}>
 <label>재료<select name="preset" defaultValue={s.preset}><option value="">선택하지 않음</option>{EXTERNAL_STUDY_PRESETS.map(id=><option value={id} key={id}>{STUDY_LABELS[id as keyof typeof STUDY_LABELS]}</option>)}</select></label>
 <label>색 모드<select name="mode" defaultValue={s.mode}><option value="light">라이트</option><option value="dark">다크</option></select></label>
 <label>미리보기 폭<select name="device" defaultValue={String(s.device)}><option value="390">390</option><option value="1280">1280</option></select></label><button type="submit">선택 적용</button>
 </form>
 {!s.preset?<p data-testid="external-study-empty">재료를 선택하면 해당 견본만 조립합니다. 목록에서는 실행하지 않습니다.</p>:result?.ok?<section className={styles.preview} data-testid="external-study-preview"><h2>{STUDY_LABELS[s.preset as keyof typeof STUDY_LABELS]}</h2><p>격리된 조립 후보 · 원본 라이선스 포함</p>
 <Thumb src={externalStudyHref(s)} title="외부 재료 실제 미리보기" width={s.device} height={s.device===390?1100:900} interactive/>
 <div className={styles.links}><a href={externalStudyHref(s)} target="_blank" rel="noreferrer">전체 화면</a><a href={externalStudyHref(s,'standalone',true)}>HTML</a><a href={externalStudyHref(s,'envelope',true)}>재생 JSON</a><a href={externalStudyHref(s,'notice',true)}>라이선스·출처</a><a href={externalStudyHref(s,'manifest',true)}>조립 기록</a></div></section>:<p role="alert">Core 조립 실패: {result&&!result.ok?result.errors.map(e=>e.code).join(', '):'확인 필요'}</p>}
 </>}
 </PageShell>;
}
