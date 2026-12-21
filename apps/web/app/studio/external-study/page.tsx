import Link from 'next/link';
import {EXTERNAL_STUDY_DOMAIN_PRESETS,EXTERNAL_STUDY_COMPOSITION_PRESET,EXTERNAL_STUDY_COMPOSABLE_SURFACES} from '@winterholic/design-system-static-kit/service';
import {PageShell} from '@/shell/PageShell';
import {Thumb} from '@/features/explore/Thumb';
import {readExternalStudy,externalStudyHref,STUDY_CATALOG,REGISTERED_BASIS_EXTENSIONS,STUDY_GROUPS,STUDY_SOURCES,studyMetadata,filterStudies,studyPageHref} from '@/features/platform/external-study-state.mjs';
import {RegisteredExtensionAnchors} from '@/features/platform/RegisteredExtensionAnchors';
import {registeredReuse} from '@/features/platform/registered-reuse.mjs';
import {externalStudyFor} from '@/features/platform/external-study.server';
import {ExternalStudyEditor} from '@/features/platform/ExternalStudyEditor';
import styles from '@/features/platform/external-study.module.css';
export const metadata={title:'외부 재료 연구 | Studio',description:'외부 오픈소스 재료의 조립 견본과 출처 검토'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function ExternalStudyPage({searchParams}:Props){
 const sp=await searchParams,q=new URLSearchParams(Object.entries(sp).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]),s=readExternalStudy(q);
 const result=s?.preset?externalStudyFor(s.preset,s.mode,s.basis):null,selected=s?.preset?studyMetadata(s.preset):undefined;
 const reuse=s?.preset?registeredReuse(s.preset,s.mode,s.device):null;
 const visible=s?filterStudies(s):[],domain=EXTERNAL_STUDY_DOMAIN_PRESETS.find((p:{id:string;label:string})=>p.id===s?.preset),composition=s?.preset===EXTERNAL_STUDY_COMPOSITION_PRESET;
 return <PageShell eyebrow="Studio · EXT" title="외부 재료 연구" lead="외부 오픈소스 기반 실제 조립 후보를 탐색합니다. 정식 재료 등록과 미감·성능 승인은 별도입니다.">
 <nav className={styles.links} aria-label="Studio 탐색"><Link href="/studio/native-study" prefetch={false}>독립 재료 연구</Link><Link href="/studio/study-compare" prefetch={false}>재료 비교</Link><Link href="/studio/library" prefetch={false}>전문 디자인 백과사전</Link><Link href="/studio/assemble" prefetch={false}>일반 디자인 조립</Link></nav>
 {!s?<p role="alert">잘못된 선택입니다. <Link href="/studio/external-study">초기화</Link></p>:<>
 <form action="/studio/external-study" method="get" className={styles.controls}>
 <label>검색<input name="q" aria-label="검색" type="search" maxLength={100} defaultValue={s.q} placeholder="이름, 출처, 기능"/></label>
 <label>분류<select name="group" aria-label="분류" defaultValue={s.group}><option value="">전체</option>{Object.entries(STUDY_GROUPS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <label>출처<select name="source" aria-label="출처" defaultValue={s.source}><option value="">전체</option>{Object.entries(STUDY_SOURCES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <label>데이터 편집<select name="editable" aria-label="데이터 편집" defaultValue={s.editable}><option value="">전체</option><option value="1">편집 가능만</option></select></label>
 <label>색 모드<select name="mode" aria-label="색 모드" defaultValue={s.mode}><option value="light">라이트</option><option value="dark">다크</option></select></label>
 <label>미리보기 폭<select name="device" aria-label="미리보기 폭" defaultValue={String(s.device)}><option value="390">390</option><option value="1280">1280</option></select></label>
 <label>재료<select name="preset" aria-label="재료" defaultValue={s.preset}><option value="">선택하지 않음</option>{STUDY_CATALOG.map(row=><option value={row.id} key={row.id}>{row.label}</option>)}<optgroup label="업무 조립 레시피">{EXTERNAL_STUDY_DOMAIN_PRESETS.map((p:{id:string;label:string})=><option key={p.id} value={p.id}>{p.label}</option>)}</optgroup><option value={EXTERNAL_STUDY_COMPOSITION_PRESET}>정적 표면 조합</option></select></label><button type="submit">선택 적용</button><Link href="/studio/external-study" prefetch={false}>초기화</Link>
 </form>
 {!s.preset?<p data-testid="external-study-empty">재료를 선택하면 해당 견본만 조립합니다. 목록에서는 실행하지 않습니다.</p>:result?.ok?<section className={styles.preview} data-testid="external-study-preview"><h2>{composition?'정적 표면 조합':domain?.label??selected?.label}</h2><p>{domain?'단일 문서 업무 조립 후보 · 합성 데이터, 독립적인 로컬 조작':'격리된 조립 후보'} · 원본 라이선스 포함</p>
 {reuse&&<section aria-label="등록 재료 재사용" data-testid="registered-reuse-handoff"><h3>이미 등록된 대안으로 조립</h3><p>{reuse.target} · 기존 Core 재료입니다. 외부 견본의 효과·동작 전체가 동일하다는 뜻은 아니며, 외부 코드를 복제하지 않습니다.</p><Link href={reuse.href} prefetch={false}>{reuse.kind==='page'?'일반 조립에서 사용':reuse.kind==='purpose'?'컴포넌트 편집에서 사용':'기반 컴포넌트 찾기'}</Link>{reuse.kind==='base'&&<p>카탈로그에서 검색 선택 컨트롤을 확인하세요. 색 모드와 화면 폭은 다음 화면에서 선택합니다.</p>}</section>}
 <RegisteredExtensionAnchors candidateKey={'external:'+s.preset} mode={s.mode} device={s.device}/>
 {REGISTERED_BASIS_EXTENSIONS.includes(s.preset)&&<nav className={styles.links} aria-label="조립 기반"><Link href={studyPageHref({...s,basis:''})} aria-current={!s.basis?'true':undefined} prefetch={false}>기존 견본</Link><Link href={studyPageHref({...s,basis:'registered'})} aria-current={s.basis==='registered'?'true':undefined} prefetch={false}>등록 재료 기반 확장</Link></nav>}
 {!s.basis&&(selected?.editable||composition)&&result.value.envelope.content?<ExternalStudyEditor key={s.preset+':'+s.mode+':'+s.device} initial={result.value} width={s.device} materialOptions={composition?EXTERNAL_STUDY_COMPOSABLE_SURFACES:undefined}/>:<>
 <Thumb src={externalStudyHref(s)} title="외부 재료 실제 미리보기" width={s.device} height={s.device===390?1100:900} interactive/>
 <div className={styles.links}><a href={externalStudyHref(s)} target="_blank" rel="noreferrer">전체 화면</a><a href={externalStudyHref(s,'standalone',true)}>HTML</a><a href={externalStudyHref(s,'envelope',true)}>재생 JSON</a><a href={externalStudyHref(s,'notice',true)}>라이선스·출처</a><a href={externalStudyHref(s,'manifest',true)}>조립 기록</a></div></>}
 </section>:<p role="alert">Core 조립 실패: {result&&!result.ok?result.errors.map(e=>e.code).join(', '):'확인 필요'}</p>}
 <section aria-labelledby="ext-compose-title"><h2 id="ext-compose-title">정적 표면 조합 연구</h2><p>5개 허용 재료에서 1~3개를 선택하고 순서와 레이아웃을 변경합니다. 정식 레지스트리 승격 전의 제한된 조합 후보입니다.</p><Link href={studyPageHref(s,EXTERNAL_STUDY_COMPOSITION_PRESET)} prefetch={false}>표면 조합 편집</Link></section>
 <section aria-labelledby="ext-domain-title"><h2 id="ext-domain-title">업무 화면 조립 레시피</h2><p>재료 수와 별도인 단일 문서 조립 후보입니다. 실제 외부 작업은 실행하지 않습니다.</p><ul className={styles.catalog} data-testid="external-domain-catalog">{EXTERNAL_STUDY_DOMAIN_PRESETS.map((p:{id:string;domain:string;label:string;description:string;materials:readonly string[]})=><li key={p.id}><small>{p.domain} · {p.materials.length}개 외부 재료</small><h3>{p.label}</h3><p>{p.description}</p><p className={styles.meta}>{p.materials.join(' · ')}</p><Link href={studyPageHref(s,p.id)} prefetch={false}>업무 화면 미리보기<span className={styles.sr}> {p.id}</span></Link></li>)}</ul></section>
 <section aria-labelledby="external-study-catalog-title"><h2 id="external-study-catalog-title">재료 카탈로그</h2><p role="status">{visible.length} / {STUDY_CATALOG.length}종 · 선택한 견본만 렌더링</p>
 <ul className={styles.catalog} data-testid="external-study-catalog">{visible.map(row=><li key={row.id}><small>{STUDY_GROUPS[row.group as keyof typeof STUDY_GROUPS]} · {STUDY_SOURCES[row.source as keyof typeof STUDY_SOURCES]}</small><h3>{row.label}</h3><p>{row.description}</p><p className={styles.meta}>{row.editable?'데이터 편집 가능':'고정 견본'} · 검증 후보</p><Link href={studyPageHref(s,row.id)} prefetch={false} aria-current={s.preset===row.id?'true':undefined}>미리보기<span className={styles.sr}> {row.id}</span></Link></li>)}</ul>{visible.length===0&&<p>조건에 맞는 재료가 없습니다.</p>}</section>
 </>}
 </PageShell>;
}
