import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {FoundationExport} from '@/features/platform/FoundationExport';
import {FOUNDATION_DEVICES,foundationChoices,foundationStudioSelection,foundationStudioHref,foundationStudioResult} from '@/features/platform/foundation-studio.mjs';
import styles from '@/features/platform/platform.module.css';

export const metadata={title:'기초 재료 견본 작업대 | Studio',description:'등록 간격과 아이콘 영역의 실제 Core 견본 및 재현 파일을 선택해 비교합니다.'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};

export default async function FoundationStudio({searchParams}:Props){
  const raw=await searchParams;
  const params=new URLSearchParams(Object.entries(raw).flatMap(([key,value])=>Array.isArray(value)?value.map(v=>[key,v]):value===undefined?[]:[[key,value]]) as [string,string][]);
  const selection=foundationStudioSelection(params);
  return <PageShell eyebrow="Studio · 기초 재료" title="기초 재료 견본 작업대" lead="등록 간격·아이콘 영역의 실제 Core 출력을 선택한 재료만 렌더하고, 동일한 HTML과 재현 요청을 내보냅니다. 전체 페이지 Blueprint와는 별도인 고정 견본입니다.">
    <p><Link href="/materials/foundations">기초 재료 전체 보기</Link> · <Link href="/studio/assemble">범용 페이지 조립</Link></p>
    {selection?<Selected selection={selection}/>:<section role="alert" data-testid="foundation-studio-invalid">지원하지 않는 재료·모드·뷰포트 또는 중복 선택입니다. <Link href="/studio/foundations">기본 견본 열기</Link></section>}
  </PageShell>;
}

function Selected({selection:s}:{selection:NonNullable<ReturnType<typeof foundationStudioSelection>>}){
  const choices=foundationChoices();
  const result=foundationStudioResult(s);
  const control=<>
    <form action="/studio/foundations" method="get">
      <label htmlFor="foundation-studio-choice">등록 기초 재료</label>
      <select id="foundation-studio-choice" name="material" defaultValue={s.material}>
        {['spacing','icon'].map(kind=><optgroup key={kind} label={kind==='spacing'?'간격 밀도':'아이콘 영역'}>
          {choices.filter(c=>c.kind===kind).map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
        </optgroup>)}
      </select>
      <input type="hidden" name="mode" value={s.mode}/><input type="hidden" name="device" value={s.device}/>
      <button type="submit">재료 선택</button>
    </form>
    <h3 className={styles.ctlTitle}>표시 모드</h3>
    <ul className={styles.chips} aria-label="표시 모드">{['light','dark'].map(mode=><li key={mode}><Link prefetch={false} href={foundationStudioHref({...s,mode})} aria-current={s.mode===mode?'true':undefined}>{mode==='light'?'라이트':'다크'}</Link></li>)}</ul>
  </>;
  const resultFiles=result.ok?result.value?.files:null;
  const preview=<section data-testid="foundation-studio-result" data-material={s.material} data-mode={s.mode}>
    <h2 className="section-title">{choices.find(c=>c.id===s.material)?.label}</h2>
    <ul className={styles.chips} aria-label="실제 화면 폭">{FOUNDATION_DEVICES.map(device=><li key={device}><Link prefetch={false} href={foundationStudioHref({...s,device})} aria-current={s.device===device?'true':undefined}>{device}px</Link></li>)}</ul>
    {resultFiles?<div style={{maxWidth:'100%',overflowX:'auto'}} tabIndex={0} aria-label="견본 실제 너비 보기">
      <iframe data-testid="foundation-studio-preview" title="선택된 Core 기초 재료 견본" sandbox="" srcDoc={resultFiles['index.html']} width={s.device} height={s.material.startsWith('spacing:')?1050:700} style={{display:'block',border:'1px solid var(--color-line)'}}/>
    </div>:<p role="alert">Core가 이 견본을 거부했습니다. 내보내기는 제공되지 않습니다.</p>}
  </section>;
  const inspector=resultFiles?<><h3 className={styles.ctlTitle}>정확한 현재 출력</h3><FoundationExport files={resultFiles}/><p className={styles.meta}>선택된 기초 재료 견본에만 해당합니다. 전체 페이지 조립, 새 재료 등록 또는 미감 승인을 뜻하지 않습니다.</p><h3 className={styles.ctlTitle}>재현 요청</h3><pre data-testid="foundation-replay" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{resultFiles['request.json']}</pre><h3 className={styles.ctlTitle}>견본 manifest</h3><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{resultFiles['manifest.json']}</pre></>:<p>Core 오류 · 파일 없음</p>;
  return <StudioWorkspace id="foundation-studio" controlLabel="기초 재료 선택" controls={control} preview={preview} inspector={inspector} initialInspectorOpen/>;
}
