import Link from 'next/link';
import {RENDER_REVISIONS} from '@winterholic/design-system-static-kit/service';
import {PageShell} from '@/shell/PageShell';
import {Thumb} from '@/features/explore/Thumb';
import {StudioDeviceLink, StudioDevicePreview} from '@/features/platform/StudioDevicePreview';
import {StudioWorkspace} from '@/features/platform/StudioWorkspace';
import {StudioModeNav} from '@/features/studio/components/StudioModeNav';
import {AssemblyShare} from '@/features/platform/AssemblyShare';
import {Unavailable} from '@/features/platform/Unavailable';
import {AssembleChartForm, type StudioChartOption} from '@/features/platform/AssembleChartForm';
import {AssembleContentForm} from '@/features/platform/AssembleContentForm';
import {BackButton} from '@/features/platform/AssembleBackButton';
import {SwapSelect} from '@/features/platform/SwapSelect';
import {STEPS, STEP_LABEL, changePurpose, chartListInput, purposeContentReady, purposeDetailHref, readState, requestOf, withQueryChoice, writeState, type AssembleState, type Step} from '@/features/platform/assemble-state';
import {assembleDesign, domainContextsForPurpose, material, materials, platformReady, probeDesign, purposeFamilies, recommend} from '@/features/platform/platform.server';
import {renderSrc, encodeRequest, MAX_REQUEST_TOKEN} from '@/features/platform/render-url';
import {LAYOUT_PAGE_PATTERN} from '@/features/platform/material-library.mjs';
import {PURPOSES, purposeOf, shortId} from '@/features/platform/labels';
import type {AssembleRequest, Candidate, Material} from '@/features/platform/types';
import styles from '@/features/platform/platform.module.css';

export const metadata = {title: '조립 | Studio', description: '페이지 유형을 고르고 디자인 방향, 후보, 재료를 바꿔 가며 실행 가능한 코드로 조립합니다.'};
type Props = {searchParams: Promise<Record<string, string | string[] | undefined>>};
const text = (r: {reason?: string}[] | undefined) => (r ?? []).map(x => x.reason).filter(Boolean) as string[];
const label = (id: string | null | undefined) => (id ? material(id)?.label ?? shortId(id) : '자동');
function StepBar({state}: {state: AssembleState}) {
  const at = STEPS.indexOf(state.step);
  return (
    <ol className={styles.steps} aria-label="조립 단계" data-testid="step-bar">
      {STEPS.map((s, i) => {
        const reachable = state.purpose || s === 'purpose';
        return (
          <li key={s} aria-current={s === state.step ? 'step' : undefined} data-done={i < at ? 'true' : undefined}>
            {reachable ? <StudioDeviceLink href={writeState({...state, step: s, pending: null})} prefetch={false}>{i + 1}. {STEP_LABEL[s]}</StudioDeviceLink> : <span>{i + 1}. {STEP_LABEL[s]}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** 새 요청이 거부되면 거부 이유와 함께 가장 바깥의 선택부터 비워(추천에 맡겨) 허용되는 상태를 찾는다. */
function repair(state: AssembleState, onProbe?: (elapsedMs: number) => void): {state: AssembleState; dropped: {what: string; reason: string}[]} {
  const dropped: {what: string; reason: string}[] = [];
  let cur = state;
  for (const key of ['type', 'set', 'palette', 'family', 'layout', 'component', 'state', 'surface', 'motion', 'background', 'media', 'style', 'shell', 'width', 'density'] as const) {
    if (!cur[key]) continue; // Removing an absent choice cannot change the Core request.
    const req = requestOf(cur);
    if (!req) break;
    const started = Date.now();
    const p = probeDesign(req);
    onProbe?.(Date.now() - started);
    if (p.ok) break;
    if (cur[key]) { dropped.push({what: `${key}=${cur[key]}`, reason: p.reason}); cur = {...cur, [key]: null}; }
  }
  return {state: cur, dropped};
}

export default async function AssemblePage({searchParams}: Props) {
  const sp = await searchParams;
  const q = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (Array.isArray(v) ? v.map(x => [k, x]) : v === undefined ? [] : [[k, v]])) as [string, string][]);
  if (!platformReady()) return <PageShell eyebrow="Studio" title="조립"><Unavailable what="조립 흐름" /></PageShell>;
  const purposeList = purposeFamilies();
  const registry = purposeList.ok ? {
    families: purposeList.value.items, visuals: purposeList.value.visuals.map(v => `family:${v.id}`),
    palettes: materials('palette').map(m => m.id), sets: materials('subtoken-set').map(m => m.id), types: materials('type-system').map(m => m.id),
  } : undefined;
  const state = readState(q, registry);
  const purpose = purposeOf(state.purpose);
  const domain = purpose ? domainContextsForPurpose(purpose.id).find(item => item.id === state.domainContext) : undefined;
  const step: Step = purpose ? state.step : 'purpose';
  const s = {...state, step};
  const here = (patch: Partial<AssembleState>) => writeState({...s, pending: null, ...patch});
  const req = requestOf(s);
  const hasCharts = Boolean(s.chartPreset || s.chartList != null);
  const edited = Object.keys(s.content).length > 0 || hasCharts;
  const chartError = chartListInput(s).error ?? (hasCharts && req && encodeRequest({...req, candidates: 4}).length > MAX_REQUEST_TOKEN ? '차트와 현재 재료를 포함한 미리보기 요청이 길이 제한을 넘었습니다. 데이터를 줄여 주세요.' : null);
  const purposeContentIsReady = purposeContentReady(s);
  const detailHref = purposeDetailHref(s, purposeList.ok ? purposeList.value.items.find(f => f.id === `purpose:${s.purposeComponent}`) : undefined);

  return (
    <PageShell eyebrow="Studio · 조립" title="디자인을 조립해 코드로 받기" lead="페이지 유형·재료·콘텐츠를 선택하고 Core 미리보기에서 확인한 뒤 코드로 가져갑니다.">
      <StudioModeNav active="assembly" assembleEnabled />
      <StepBar state={s} />
      <div className={styles.toolbar}>
        <BackButton />
        <AssemblyShare />
        <span className={styles.meta} data-testid="selection-summary">{purpose ? `${purpose.label}${domain ? ` · ${domain.label}` : ''}${s.style ? ` · 방향 ${label(`style-context:${s.style}`)}` : ''}${s.palette ? ` · ${label(`palette:${s.palette}`)}` : ''}${s.set ? ` · ${label(`subtoken-set:${s.set}`)}` : ''}${s.type ? ` · ${label(`type-system:${s.type}`)}` : ''}${s.family ? ` · ${label(`family:${s.family}`)}` : ''}${s.purposeComponent ? ` · 목적 재료 ${label(`purpose:${s.purposeComponent}`)} (${s.pvisual ?? '시각 기본값'})` : ''}` : '페이지 유형을 골라 주세요'}</span>
      </div>
      {!purposeContentIsReady ? (
        <section className="note" role="alert" data-testid="purpose-content-issues">
          <h2 className="section-title">목적 재료 입력을 확인해 주세요</h2>
          <p>URL에서 일부 콘텐츠를 읽지 못해 미리보기와 내보내기를 막았습니다. {s.pcontentIssues.join(' ')}</p>
          {detailHref ? <p><Link href={detailHref} prefetch={false} className={styles.chipLink} data-testid="repair-purpose-content">{purpose?.label ?? '목적 재료'} 상세에서 선택과 콘텐츠 수정</Link></p> : null}
        </section>
      ) : chartError ? (
        <section className="note" data-testid="chart-input-issues"><p role="alert">{chartError}</p><AssembleChartForm state={{chartPreset: s.chartPreset, chartData: s.chartData, chartList: s.chartList}} options={chartOptions()} /></section>
      ) : (
        <>
          {step === 'purpose' && <PurposeStep state={s} edited={edited} here={here} />}
          {step === 'direction' && purpose && <DirectionStep state={s} here={here} />}
          {step === 'compare' && purpose && req && <CompareStep state={s} here={here} />}
          {step === 'swap' && purpose && req && <SwapStep state={s} here={here} />}
          {step === 'content' && purpose && req && <ContentStep state={s} />}
          {step === 'export' && purpose && req && <ExportStep state={s} />}
        </>
      )}
    </PageShell>
  );
}

type StepProps = {state: AssembleState; here: (patch: Partial<AssembleState>) => string};

function PurposeStep({state, edited, here}: StepProps & {edited: boolean}) {
  const pending = state.pending ? purposeOf(state.pending) : null;
  if (pending) {
    // 사용자가 고친 콘텐츠가 있을 때 페이지 유형을 바꾸면 무엇이 바뀌고 내 문구가 남는지를 먼저 보여 준다.
    const fixed = repair({...changePurpose(state, pending.id, {keepType: true}), pending: null});
    const next = fixed.state;
    const out = assembleDesign({...requestOf(next)!, candidates: 1});
    const html = out.ok ? out.value.candidates[0].value.html : '';
    const kept = Object.entries(state.content).filter(([, v]) => html.includes(v.replace(/&/g, '&amp;')));
    const lost = Object.entries(state.content).filter(([f]) => !kept.some(([k]) => k === f));
    return (
      <section aria-labelledby="impact-title" data-testid="impact-panel">
        <h2 className="section-title" id="impact-title">{pending.label}로 바꿀까요?</h2>
        <dl className="prose">
          <dt>바뀌는 페이지</dt><dd>{purposeOf(state.purpose)?.label ?? '없음'} → {pending.label}</dd>
          <dt>내가 고친 문구</dt><dd data-testid="impact-kept">{Object.keys(state.content).length}곳 중 {kept.length}곳이 새 페이지에 그대로 들어가고 {lost.length}곳은 들어가지 않습니다{lost.length ? ` (${lost.map(([f]) => f).join(', ')})` : ''}.</dd>
          <dt>맞지 않아 비우는 재료</dt><dd data-testid="impact-dropped">{fixed.dropped.length ? fixed.dropped.map(d => `${d.what}: ${d.reason}`).join(' / ') : '없음 (현재 재료를 그대로 씁니다)'}</dd>
        </dl>
        {!out.ok ? <p role="alert" className="note">이 조합으로는 조립되지 않습니다: {out.errors.map(e => e.message).join(' ')}</p> : null}
        <p className="btn-row">
          <Link href={writeState({...next, step: 'direction', pending: null})} prefetch={false} className={styles.chipLink} data-testid="impact-apply">바꾸기</Link>
          <Link href={here({purpose: state.purpose, step: 'purpose'})} prefetch={false} className={styles.chipLink}>취소</Link>
        </p>
      </section>
    );
  }
  return (
    <section aria-labelledby="purpose-title">
      <h2 className="section-title" id="purpose-title">무엇을 만들까요?</h2>
      <p><Link href="/studio/layout-compose" prefetch={false} className={styles.chipLink}>레이아웃 슬롯 조립</Link> <span className={styles.meta}>등록 재료를 슬롯별로 편집하고 실제 Core로 검증합니다.</span></p>
      <p><Link href="/studio/agent-runs" prefetch={false} className={styles.chipLink}>AI 실행 작업 공간</Link> <Link href="/studio/topology" prefetch={false} className={styles.chipLink}>서비스 의존 그래프</Link> <Link href="/studio/timeline" prefetch={false} className={styles.chipLink}>시간축 작업 공간</Link> <span className={styles.meta}>대화·근거·실행 그래프 견본을 검토하고 내보냅니다.</span></p>
      <p><Link href="/studio/spatial" prefetch={false} className={styles.chipLink}>공간형 작업 공간</Link> <span className={styles.meta}>좌석·위치·시설 상태 견본</span></p>
      <p><Link href="/studio/trade" prefetch={false} className={styles.chipLink}>상거래·금융 작업 공간</Link> <span className={styles.meta}>상품·배송·호가·회계 원장 견본</span></p>
      <p><Link href="/studio/civic-learning" prefetch={false} className={styles.chipLink}>교육·의료·인사·공공 작업 공간</Link> <span className={styles.meta}>평가·방문 기록·지원자 비교·단계별 신청 견본</span></p>
      <p><Link href="/studio/expression" prefetch={false} className={styles.chipLink}>창작·전문 시각화 작업 공간</Link> <span className={styles.meta}>파형·레이어·인벤토리·작품·분포·관측 행렬</span></p>
      <p><Link href="/studio/library" prefetch={false} className={styles.chipLink}>전문 디자인 백과사전 및 조립 보드</Link> <span className={styles.meta}>도메인 과업, 전문 견본, 독립 문서 조합</span></p>
      <p><Link href="/studio/domain-pages" prefetch={false} className={styles.chipLink}>도메인별 실제 페이지 견본</Link> <span className={styles.meta}>업무·출판 화면의 정상 및 예외 상황 조립</span></p>
      <p><Link href="/studio/visual-study" prefetch={false} className={styles.chipLink}>시각 언어 비교 연구</Link> <span className={styles.meta}>기존 12종과 신규 후보 5종의 동일 조건 비교</span></p>
      <ul className={styles.grid} data-cols="3" data-testid="purpose-grid">
        {PURPOSES.map(p => {
          const request: AssembleRequest = {purpose: p.id, candidates: 1};
          const next = changePurpose(state, p.id);
          const go = edited && state.purpose && state.purpose !== p.id ? here({pending: p.id}) : writeState({...next, style: null, step: 'direction', pending: null});
          return (
            <li key={p.id} className={styles.cell} data-purpose={p.id}>
              <Thumb src={renderSrc(request)} preview={{kind: 'assemble', request}} title={`${p.label} 예시`} />
              <h3>{p.label}</h3>
              <p className={styles.meta}>{p.blurb}</p>
              <Link href={go} prefetch={false} className={styles.chipLink} aria-current={state.purpose === p.id ? 'true' : undefined}>{p.label} 선택</Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function DirectionStep({state, here}: StepProps) {
  const purpose = purposeOf(state.purpose)!;
  const rec = recommend({kind: 'style-context', ...(state.domainContext ? {domainContext: state.domainContext} : {context: purpose.context})});
  const ranked = rec.ok ? rec.value.ranked.slice(0, 6) : [];
  return (
    <section aria-labelledby="dir-title">
      <h2 className="section-title" id="dir-title">어떤 분위기로 만들까요?</h2>
      <p className="prose">{purpose.label}에 어울리는 스타일 맥락을 추천 순서로 보여 줍니다. 방향을 고르면 모서리, 그림자, 모션, 셸이 함께 정해집니다.</p>
      <ul className={styles.grid} data-cols="3" data-testid="direction-grid">
        {ranked.map(r => {
          const request = {...requestOf({...state, style: shortId(r.id)})!, candidates: 1};
          const probe = probeDesign(request);
          return (
            <li key={r.id} className={styles.cell} data-style={shortId(r.id)}>
              {probe.ok ? <Thumb src={renderSrc(request)} title={`${label(r.id)} 방향`} /> : <p className="note">{probe.reason}</p>}
              <h3>{label(r.id)}</h3>
              <p className={styles.meta}>{((material(r.id)?.mood as string[] | undefined) ?? []).join(' · ')}</p>
              <ul className={styles.reasons}>{(text(r.reasons).length ? text(r.reasons).slice(0, 2) : [`${purpose.label}의 맥락(${purpose.context})에 맞는 스타일입니다.`]).map(t => <li key={t}>{t}</li>)}</ul>
              {probe.ok ? <Link className={styles.chipLink} href={here({style: shortId(r.id), step: 'compare'})} prefetch={false}>이 방향으로 계속</Link> : null}
            </li>
          );
        })}
      </ul>
      <div className={styles.studioNextActions}><Link href={here({style: null, step: 'compare'})} prefetch={false} className={styles.chipLink}>방향 없이 후보 보기</Link><Link href={here({step: 'swap'})} prefetch={false} className={styles.chipLink}>재료부터 직접 선택</Link></div>
    </section>
  );
}

function CompareStep({state, here}: StepProps) {
  const request = requestOf(state, 4)!;
  const out = assembleDesign(request);
  if (!out.ok) return <p role="alert" className="note">{out.errors.map(e => `${e.code}: ${e.message}`).join(' / ')}</p>;
  const {candidates, blocked, comparison} = out.value;
  const pick = (c: Candidate) => {
    const sel = c.selection as {palette?: string; subtokenSet?: string; typeSystem?: string; families?: Record<string, string>};
    const fam = sel.families ? Object.values(sel.families)[0] : null;
    return here({palette: sel.palette ? shortId(sel.palette) : null, set: sel.subtokenSet ? shortId(sel.subtokenSet) : null, type: sel.typeSystem ? shortId(sel.typeSystem) : null, family: fam ? shortId(fam) : state.family, step: 'swap'});
  };
  return (
    <section aria-labelledby="cmp-title">
      <h2 className="section-title" id="cmp-title">후보 {candidates.length}개</h2>
      <ul className={styles.grid} data-cols="3" data-testid="candidates">
        {candidates.map((c, i) => (
          <li key={c.id} className={styles.cell} data-rank={c.rank}>
            <Thumb src={renderSrc(request, {index: i})} title={`후보 ${c.rank}`} />
            <h3>후보 {c.rank} <span className={styles.tag} data-tone={c.quality.ok ? 'good' : 'bad'}>{c.quality.ok ? '품질 검사 통과' : '검사 실패'}</span></h3>
            <p className={styles.meta}>{c.decisions.filter(d => d.slot !== 'layout.pattern').map(d => `${shortId(d.id)}(${d.source === 'intent' ? '고름' : '추천'})`).join(' · ')}</p>
            <ul className={styles.reasons}>{c.reasons.slice(0, 3).map(t => <li key={t}>{t}</li>)}</ul>
            <Link href={pick(c)} prefetch={false} className={styles.chipLink}>이 후보로 계속</Link>
          </li>
        ))}
      </ul>
      {comparison?.against?.length ? <ul className={styles.reasons} data-testid="comparison">{comparison.against.flatMap(a => a.sentences ?? (a.summary ? [a.summary] : [])).slice(0, 4).map(t => <li key={t}>{t}</li>)}</ul> : null}
      <h2 className="section-title">막힌 후보</h2>
      {blocked.length ? <ul className={styles.rejected} data-testid="blocked">{blocked.slice(0, 8).map((b, i) => <li key={b.id ?? i}><strong>{b.id ? label(b.id) : '조합'}</strong>{b.blocked.slice(0, 2).map(x => <span key={x.reason}>{x.reason}</span>)}</li>)}</ul> : <p className={styles.meta} data-testid="blocked">이 요청에서 막힌 후보는 없습니다.</p>}
    </section>
  );
}

/** Mutable candidate checks are deferred until their list is opened. */
function SwapStep({state, here}: StepProps) {
  const purpose = purposeOf(state.purpose)!;
  const request = requestOf(state)!;
  const out = assembleDesign(request);
  const repaired = out.ok ? {state, dropped: []} : repair(state);
  // Every mutable swap option is verified on demand by the full-request Core API.
  // Recommendations and candidate requests that would be overwritten by pending
  // verdicts are deliberately not computed on initial page render.
  const choices = (kind: string) => materials(kind).map(m => ({value: shortId(m.id), label: m.label}));
  const axisOptions = (axis: 'shell' | 'width' | 'density') => materials('axis-value').filter(m => m.id.startsWith(`axis-value:${axis}.`)).map(m => {
    const value = m.id.slice(`axis-value:${axis}.`.length);
    return {value, label: m.label ?? value};
  });
  const layoutOptions = materials('layout').map(m => {
    const id = shortId(m.id);
    // pattern 으로 조립되는 layout 은 페이지 패턴 재료(`reuses: pattern:*`)뿐이다. 나머지는 컴포넌트·프리미티브 단위라 요청 필드가 없다.
    if (!(id in LAYOUT_PAGE_PATTERN)) return {value: id, label: m.label, disabled: true, immutable: true, reason: `${m.label}는 페이지 전체 패턴이 아니라 ${(((material(m.id)?.reuses as string[] | undefined) ?? []).join(', ')) || '부분 구성'} 단위라서 조립 요청의 레이아웃(pattern)으로 고를 수 없습니다.`};
    return {value: id, label: m.label};
  });
  const contextOptions = choices('style-context');
  const componentOptions = choices('base-component');
  const stateOptions = choices('state-pattern');
  const spacingOptions = materials('spacing').map(m => {
    const density = typeof m.density === 'string' ? m.density : shortId(m.id);
    return {value: density, label: m.label};
  });
  const iconOptions = materials('icon').map(m => ({value: shortId(m.id), label: m.label, disabled: true, reason: 'Core assembleDesign 요청에는 아이콘 영역 선택 필드가 없어 결과에 반영할 수 없습니다.'}));
  const materialOptions = {
    palette: choices('palette'), set: choices('subtoken-set'), type: choices('type-system'),
    family: choices('family'), surface: choices('surface'), motion: choices('motion'),
    background: choices('background'), media: choices('media'),
  };
  return (
    <section aria-labelledby="swap-title">
      <h2 className="section-title" id="swap-title">재료를 바꿔 보세요</h2>
      <StudioWorkspace id="studio-swap" controlLabel="재료 설정" preview={<div className={`${styles.stage} ${styles.studioPreviewStage}`} aria-label="현재 조립 미리보기">
          {out.ok
            ? <div data-testid="swap-preview" data-request={JSON.stringify(request)}><StudioDevicePreview
                src={renderSrc(request)} title={`${purpose.label} 미리보기`} /></div>
            : <StudioDevicePreview error={<div role="alert" className="note" data-testid="swap-error"><p>{out.errors.map(e => `${e.code}: ${e.message}`).join(' / ')}</p>{repaired.dropped.length ? <p><StudioDeviceLink href={writeState({...repaired.state, step: 'swap', pending: null})} prefetch={false} className={styles.chipLink} data-testid="swap-repair">충돌하는 선택({repaired.dropped.map(d => d.what).join(', ')}) 풀고 계속</StudioDeviceLink></p> : null}</div>} />}
          <p><StudioDeviceLink href={here({step: 'content'})} prefetch={false} className={styles.chipLink}>콘텐츠 수정으로</StudioDeviceLink></p>
        </div>} inspector={<div className={styles.workspaceInspectorContent}>
          {out.ok ? <><p className={styles.meta}>품질 검사: {out.value.candidates[0]?.quality.ok ? '통과' : '실패'}</p><h3 className={styles.ctlTitle}>선택 및 추천 근거</h3><ul className={styles.reasons} data-testid="decisions">{out.value.decisions.map((d,i) => <li key={d.slot+'-'+i}>{d.slot}: {shortId(String(d.id))} ({d.source === 'intent' ? '내가 고름' : '추천'}){text(d.reasons as {reason?: string}[]).length ? ` — ${text(d.reasons as {reason?: string}[])[0]}` : ''}</li>)}</ul></> : <p className={styles.meta}>미리보기의 Core 오류를 확인하고 재료를 수정하세요.</p>}
          <StudioDeviceLink href={here({step:'export'})} prefetch={false} className={styles.chipLink}>내보내기 확인</StudioDeviceLink>
        </div>} controls={<div className={`${styles.controls} ${styles.studioSwapControls}`} data-testid="swap-controls" data-style-scope="studio-swap">
          <fieldset className={styles.studioControlGroup}><legend>색상·타이포그래피</legend>
          {/* Defer candidate checks until a control opens; palettes are viewport-prioritized in every context. */}
          <SwapSelect id="s-palette" label="팔레트" param="palette" value={state.palette ?? ''} placeholder="추천에 맡김" options={materialOptions.palette} validateBeforeSelect />
          <SwapSelect id="s-set" label="서브토큰 세트" param="set" value={state.set ?? ''} placeholder="추천에 맡김" options={materialOptions.set} className={styles.studioSetControl} validateBeforeSelect />
          <SwapSelect id="s-type" label="타이포 시스템" param="type" value={state.type ?? ''} placeholder="추천에 맡김" options={materialOptions.type} validateBeforeSelect />
          <ul className={styles.chips} aria-label="색 모드">{(['light', 'dark'] as const).map(m => <li key={m}><StudioDeviceLink href={here({mode: m})} prefetch={false} aria-current={(state.mode ?? 'light') === m ? 'true' : undefined}>{m === 'dark' ? '다크' : '라이트'}</StudioDeviceLink></li>)}</ul>
          </fieldset>
          <fieldset className={styles.studioControlGroup}><legend>페이지 구조·컴포넌트</legend>
          <SwapSelect id="s-domain-context" label="제품 맥락" param="domainContext" value={state.domainContext ?? ''}
            options={[{value: '', label: '페이지 유형 기본값'}, ...domainContextsForPurpose(purpose.id).map(domain => ({value: domain.id, label: domain.label}))]} />
          <SwapSelect id="s-family" label="컴포넌트 패밀리" param="family" value={state.family ?? ''} placeholder="추천에 맡김" hint={state.component ? undefined : '컴포넌트를 함께 고르면 미리보기에 반영됩니다.'} options={materialOptions.family} validateBeforeSelect />
          <SwapSelect id="s-style-context" label="디자인 맥락" param="style" value={state.style ?? ''} placeholder="Core 추천" options={contextOptions} validateBeforeSelect />
          <SwapSelect id="s-layout" label="레이아웃" param="layout" value={state.layout ?? ''} placeholder="Core 추천" options={layoutOptions} validateBeforeSelect />
          <SwapSelect id="s-component" label="컴포넌트" param="component" value={state.component ?? ''} placeholder="Core 추천" options={componentOptions} validateBeforeSelect />
          </fieldset>
          <fieldset className={styles.studioControlGroup}><legend>표면·동작·상태</legend>
          <SwapSelect id="s-surface" label="표면" param="surface" value={state.surface ?? ''} placeholder="방향에 맡김" options={materialOptions.surface} validateBeforeSelect />
          <SwapSelect id="s-motion" label="모션" param="motion" value={state.motion ?? ''} placeholder="방향에 맡김" options={materialOptions.motion} validateBeforeSelect />
          <SwapSelect id="s-background" label="배경" param="background" value={state.background ?? ''} placeholder="방향에 맡김" options={materialOptions.background} validateBeforeSelect />
          <SwapSelect id="s-media" label="미디어" param="media" value={state.media ?? ''} placeholder="방향에 맡김" options={materialOptions.media} validateBeforeSelect />
          <SwapSelect id="s-state-pattern" label="상태 패턴" param="state" value={state.state ?? ''} placeholder="Core 추천" options={stateOptions} validateBeforeSelect />
          </fieldset>
          <fieldset className={styles.studioControlGroup}><legend>배치·밀도</legend>
          <ul className={styles.chips} aria-label="렌더링 버전"><li><StudioDeviceLink href={here({renderRevision: undefined})} prefetch={false} aria-current={state.renderRevision === undefined ? 'true' : undefined}>기존 렌더링</StudioDeviceLink></li>{RENDER_REVISIONS.map((revision:string)=><li key={revision}><StudioDeviceLink href={here({renderRevision: revision})} prefetch={false} aria-current={state.renderRevision === revision ? 'true' : undefined}>{revision==='responsive-1'?'반응형 개정판':revision==='responsive-2'?'템플릿 품질 개선판':'이미지 구도 개선판'}</StudioDeviceLink></li>)}</ul>
          <SwapSelect id="s-shell" label="셸" param="shell" value={state.shell ?? ''} placeholder="방향에 맡김" options={axisOptions('shell')} validateBeforeSelect />
          <SwapSelect id="s-width" label="폭" param="width" value={state.width ?? ''} placeholder="방향에 맡김" options={axisOptions('width')} validateBeforeSelect />
          <SwapSelect id="s-density" label="간격 토큰·밀도" param="density" value={state.density ?? ''} placeholder="방향에 맡김" options={spacingOptions} validateBeforeSelect />
          </fieldset>
          <fieldset className={styles.studioControlGroup}><legend>추가 재료</legend>
          <SwapSelect id="s-icon-area" label="아이콘 영역" param="icon" value="" placeholder="Core 연결 대기" options={iconOptions} />
          </fieldset>
        </div>} />
    </section>
  );
}

/** Registry examples only; no web-side chart renderer. */
function chartOptions(): StudioChartOption[] {
  return materials('chart-preset').map(m => {
    const example = (material(m.id)?.examples as Record<string, unknown>[] | undefined)?.[0];
    const sample = example ? Object.fromEntries(Object.entries(example).filter(([key]) => !['type', 'kind', 'preset'].includes(key))) : {};
    return {value: shortId(m.id), label: m.label, sample: JSON.stringify(sample, null, 2)};
  });
}

function ContentStep({state}: {state: AssembleState}) {
  const purpose = purposeOf(state.purpose)!;
  const request = requestOf(state)!;
  const out = assembleDesign(request);
  return (
    <section aria-labelledby="content-title">
      <h2 className="section-title" id="content-title">문구를 고쳐 보세요</h2>
      <StudioWorkspace id="studio-content" controlLabel="콘텐츠 설정"
        controls={<div className={styles.controls}><AssembleContentForm key={JSON.stringify(state.content)} values={state.content} />{state.purpose === 'work-dashboard' || state.chartPreset || state.chartList != null ? <AssembleChartForm state={{chartPreset: state.chartPreset, chartData: state.chartData, chartList: state.chartList}} options={chartOptions()} /> : null}</div>}
        preview={<div className={styles.stage}>
          {out.ok ? <div data-testid="content-preview" data-request={JSON.stringify(request)}><StudioDevicePreview src={renderSrc(request)} title={`${purpose.label} 미리보기`} /></div> : <p role="alert" className="note">{out.errors.map(e => e.message).join(' ')}</p>}
          <p><StudioDeviceLink href={writeState({...state, step: 'export'})} prefetch={false} className={styles.chipLink}>내보내기로</StudioDeviceLink></p>
        </div>}
        inspector={<div className={styles.workspaceInspectorContent}><p className={styles.meta}>콘텐츠는 적용 후 URL에 저장되며 현재 조합의 Core 요청으로 검증됩니다.</p>{out.ok ? <p className={styles.meta}>품질 검사: {out.value.candidates[0]?.quality.ok ? '통과' : '실패'}</p> : <p className={styles.meta}>미리보기의 오류를 확인하세요.</p>}<StudioDeviceLink href={writeState({...state, step:'swap'})} prefetch={false} className={styles.chipLink}>재료 다시 바꾸기</StudioDeviceLink></div>}
      />
    </section>
  );
}

function ExportStep({state}: {state: AssembleState}) {
  const request = requestOf(state)!;
  const out = assembleDesign(request);
  if (!out.ok) return <p role="alert" className="note">{out.errors.map(e => e.message).join(' ')}</p>;
  const top = out.value.candidates[0];
  const m = {contrast: (top.quality as {contrast?: {ok?: boolean; roles?: number; failures?: unknown[]}}).contrast};
  return (
    <section aria-labelledby="export-title">
      <h2 className="section-title" id="export-title">코드로 가져가기</h2>
      <StudioWorkspace id="studio-export" controlLabel="내려받기" initialInspectorOpen
        preview={<div className={styles.stage}>
          <div data-testid="export-preview" data-request={JSON.stringify(request)}><StudioDevicePreview src={renderSrc(request)} title="내보낼 디자인 미리보기" /></div>
          <StudioDeviceLink href={writeState({...state,step:'swap'})} prefetch={false} className={styles.chipLink}>재료 다시 바꾸기</StudioDeviceLink>
        </div>}
        controls={<div className={styles.workspaceInspectorContent}>
          <p className={styles.meta}>현재 조합의 검증된 Core 출력입니다. 완성 HTML은 바로 실행할 수 있고 Blueprint는 재조립을 위한 설계입니다.</p>
          <ul className={styles.exportFiles} aria-label="내려받기" data-testid="downloads">
            {(['standalone', 'html', 'css', 'manifest', 'blueprint'] as const).map(part => <li key={part}><a href={renderSrc(request, {part, download: true})} download data-part={part}>{{standalone: '완성 HTML 문서', html: 'HTML 본문', css: 'CSS', manifest: 'manifest(JSON)', blueprint: 'Blueprint(JSON)'}[part]}</a></li>)}
          </ul>
          <details className={styles.code}><summary>HTML 본문 보기 ({top.value.html.length.toLocaleString()}자)</summary><pre tabIndex={0}><code data-testid="export-html">{top.value.html.slice(0, 20000)}</code></pre></details>
        </div>}
        inspector={<div className={styles.workspaceInspectorContent}>
          <p className={styles.meta} data-testid="checks">검사 결과: 품질 검사 {top.quality.ok ? '통과' : '실패'} · 접근성 대비 {m.contrast?.ok ? '통과' : '확인 필요'}({m.contrast?.roles ?? 0}개 역할, 실패 {m.contrast?.failures?.length ?? 0})</p>
          <h3 className={styles.ctlTitle}>왜 이렇게 됐나</h3>
          <ul className={styles.recoList} data-testid="why">{out.value.decisions.map((d,i) => <li key={d.slot+'-'+i}><strong>{d.slot}: {label(String(d.id))}</strong><span>{d.source === 'intent' ? '내가 고른 값' : '추천'}{text(d.reasons as {reason?: string}[]).length ? ` · ${text(d.reasons as {reason?: string}[]).join(' · ')}` : ''}</span></li>)}</ul>
        </div>} />
    </section>
  );
}
