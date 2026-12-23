import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioModeNav} from '@/features/studio/components/StudioModeNav';
import {materials,purposeFamilies,platformReady} from '@/features/platform/platform.server';
import {resolvePurposeStudioHandoffDisplayAsync} from '@/features/platform/purpose-handoff-display.server.mjs';
import {PURPOSE_STUDIO_RECIPES,purposeRecipeSelection,purposeRecipeHref,purposeRecipeInput} from '@/features/platform/purpose-studio-recipes.mjs';
import styles from '@/features/platform/platform.module.css';
export const metadata={title:'목적 재료 조립 경로 | Studio',description:'단일 배치와 등록 예시를 활용한 실제 페이지 조립'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function PurposeRecipePage({searchParams}:Props){
 const raw=await searchParams;
 const q=new URLSearchParams(Object.entries(raw).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const s=purposeRecipeSelection(q);
 const list=purposeFamilies();
 const family=s&&list.ok?list.value.items.find(f=>f.id===s.recipe.id):undefined;
 const registry=list.ok?{families:list.value.items,visuals:list.value.visuals.map(v=>'family:'+v.id),palettes:materials('palette').map(m=>m.id),sets:materials('subtoken-set').map(m=>m.id),types:materials('type-system').map(m=>m.id)}:null;
 const input=s&&family&&registry?purposeRecipeInput(family,s,registry):null;
 let result:Awaited<ReturnType<typeof resolvePurposeStudioHandoffDisplayAsync>>|null=null;
 let failure:string|null=null;
 if(input&&family&&registry)try{result=await resolvePurposeStudioHandoffDisplayAsync({family,cq:input.cq,registry});}catch{failure='Core 판정에 실패했습니다. 다시 시도해 주세요.';}
 return <PageShell eyebrow="Studio · 목적 재료" title="목적 재료 조립 경로" lead="기본 자동 배치가 어려웠던 재료의 명시적 단일 슬롯·시각 패밀리·예시를 선택해 현재 Core에서 확인합니다. 기존 편집 콘텐츠를 덮어쓰지 않습니다.">
  <StudioModeNav active="assembly" assembleEnabled={platformReady()}/>
  {!s?<p role="alert" data-testid="purpose-recipe-invalid">지원하지 않는 재료 또는 선택입니다. <Link href="/studio/purpose-recipes">기본 경로</Link></p>:<>
  <form action="/studio/purpose-recipes" method="get">
   <label htmlFor="purpose-recipe-choice">목적 재료 ({PURPOSE_STUDIO_RECIPES.length}개)</label>
   <select id="purpose-recipe-choice" name="family" defaultValue={s.recipe.id}>{PURPOSE_STUDIO_RECIPES.map(r=><option key={r.id} value={r.id}>{list.ok?list.value.items.find(f=>f.id===r.id)?.label??r.id:r.id}</option>)}</select>
   <input type="hidden" name="mode" value={s.mode}/><input type="hidden" name="device" value={s.device}/>
   <button type="submit">조립 경로 확인</button>
  </form>
  <ul className={styles.chips} aria-label="표시 모드">{(['light','dark'] as const).map(mode=><li key={mode}><Link href={purposeRecipeHref({...s,mode})} prefetch={false} aria-current={s.mode===mode?'true':undefined}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
  <ul className={styles.chips} aria-label="화면 폭">{[1280,390].map(device=><li key={device}><Link href={purposeRecipeHref({...s,device})} prefetch={false} aria-current={s.device===device?'true':undefined}>{device===390?'모바일 390':'데스크톱 1280'}</Link></li>)}</ul>
  <section data-testid="purpose-recipe-result" data-family={s.recipe.id} data-mode={s.mode}>
   <h2 className="section-title">{family?.label??s.recipe.id}</h2>
   <dl><dt>시각 패밀리</dt><dd>{s.recipe.visual}</dd><dt>단일 배치</dt><dd>{s.recipe.placement}</dd><dt>콘텐츠 선택</dt><dd>{s.recipe.configuration==='shell-example'?'페이지 셸에 맞춘 메뉴 예시':s.recipe.configuration==='registered-example'?'등록 예시의 변형·속성·콘텐츠':'기본 콘텐츠'}</dd></dl>
   {result?.allowed&&result.handoff?<p><Link data-testid="purpose-recipe-handoff" href={result.handoff.href} prefetch={false}>Core 검증된 페이지 조립 열기</Link></p>:<p role="alert" data-testid="purpose-recipe-refused">{failure??result?.handoffReason??'등록 재료 또는 Core 판정을 확인하지 못했습니다.'}</p>}
   {input?<p><Link href={input.detailHref} prefetch={false}>재료 상세에서 변형·콘텐츠 수정</Link></p>:null}
   <p className={styles.meta}>현재 선택만 실제 조립합니다. 다른 조합은 별도 검증이 필요합니다.</p>
  </section>
  </>}
 </PageShell>;
}
