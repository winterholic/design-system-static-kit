import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Suspense} from 'react';
import {PageShell} from '@/shell/PageShell';
import {MaterialsNav, LibraryKindLink} from '@/features/materials/MaterialsNav';
import {RelatedMaterials} from '@/features/materials/RelatedMaterials';
import {PurposeDetailNav} from '@/features/components/PurposeDetailNav';
import {specimenGeometry} from '@/features/components/specimen-model.mjs';
import specimenStyles from '@/features/components/components.module.css';
import {purposeDetailTabs, purposeDetailTab, purposeTabHref, purposeSpecimens} from '@/features/components/purpose-detail-model.mjs';
import type {CQ} from '@/features/platform/component-view-state';
import {Thumb} from '@/features/explore/Thumb';
import {Unavailable} from '@/features/platform/Unavailable';
import {ContentForm, QuerySelect} from '@/features/platform/QueryControls';
import {PurposeTypeSelect} from '@/features/platform/PurposeTypeSelect';
import {contextOf, cqHref, probe, readCQ, requestFor, VISUALS} from '@/features/platform/component-view.server';
import {PurposeStudioHandoffDisplay} from '@/features/platform/PurposeStudioHandoffDisplay';
import {registeredExampleCQ, topbarLandingExampleCQ, drawerLandingExampleCQ, sidebarDashboardExampleCQ, collapsibleSidebarSettingsExampleCQ, bottomMobileExampleCQ} from '@/features/platform/purpose-handoff.mjs';
import {assembleComponents, assembleDesign, materials, platformReady, purposeFamilies, recommend} from '@/features/platform/platform.server';
import {renderSrc} from '@/features/platform/render-url';
import {shortId} from '@/features/platform/labels';
import {PURPOSE_PLACEMENTS, SINGLE_AUTO_PLACEMENT} from '@/features/platform/material-library.mjs';
import styles from '@/features/platform/platform.module.css';

type Props = {params: Promise<{group: string; name: string}>; searchParams: Promise<Record<string, string | string[] | undefined>>};
const AXIS_LABEL: Record<string, string> = {layout: '배치', trend: '추세', emphasis: '강조', size: '크기', behavior: '동작', state: '상태', media: '미디어', tone: '톤', density: '밀도'};

export default async function PurposeFamilyPage({params, searchParams}: Props) {
  const {group, name} = await params;
  const sp = await searchParams;
  if (!platformReady()) return <PageShell eyebrow="Components" title="컴포넌트"><Unavailable what="컴포넌트 비교" /></PageShell>;
  const list = purposeFamilies();
  if (!list.ok) return <PageShell eyebrow="Components" title="컴포넌트"><Unavailable what="목적 패밀리" requires={'listPlatformMaterials({kind: "purpose-family"}) 목적 패밀리 기록'} /></PageShell>;
  // 시각 패밀리 이름은 Core 재료 기록에서 읽는다. 화면에 고정 이름표를 두면 Core가 패밀리를 늘릴 때 빈 칩·빈 제목이 생긴다.
  const VISUAL_LABEL: Record<string, string> = Object.fromEntries(list.value.visuals.map(v => [v.id, v.label]));
  const fam = list.value.items.find(f => f.id === `purpose:${group}.${name}`);
  if (!fam) notFound();
  const base = `/components/purpose/${group}/${name}`;
  const palettes = materials('palette'), sets = materials('subtoken-set'), types = materials('type-system');
  const cq = readCQ(sp, fam, {visuals: list.value.visuals.map(v => `family:${v.id}`), palettes: palettes.map(m => m.id), sets: sets.map(m => m.id), types: types.map(m => m.id)});
  const notes: string[] = [];
  const active = purposeDetailTab(typeof sp.tab === 'string' ? sp.tab : null, fam);
  const tabs = purposeDetailTabs(fam).map(tab => ({...tab, href: purposeTabHref(cqHref(base, fam, cq), tab.id)}));
  const here = (patch: Partial<CQ> = {}) => purposeTabHref(cqHref(base, fam, cq, patch), active);
  const geometry = specimenGeometry(fam.id, fam.group);
  const editor = active === 'playground';
  const preview = editor || active === 'overview';

  // 선택지 판정: 값 하나씩 바꿔 서비스에 시험 렌더하고, 거부되면 비활성과 이유를 보인다(조합이 금지된 값도 여기서 걸린다).
  // Render the selected component first so the current visual/variant/prop probes
  // can reuse its exact verdict. Keep complete outputs for visual comparison cards.
  const main = requestFor(fam, cq);
  const mainOut = preview || active === 'code' ? assembleComponents(main) : null;
  const exampleCq: CQ = registeredExampleCQ(fam, cq);
  const exampleHref = here(exampleCq);
  // Only probe a different registered specimen after the current render failed.
  const exampleRecoverable = Boolean(mainOut && !mainOut.ok && exampleHref !== here() && probe(fam, exampleCq, {}).ok);
  const visualOk = Object.fromEntries((editor || active === 'variants' ? VISUALS : []).map(v => {
    const result = v === cq.visual && mainOut ? mainOut : editor ? probe(fam, cq, {visual: v}) : assembleComponents(requestFor(fam, cq, v));
    return [v, result.ok ? {ok: true as const} : {ok: false as const, reason: 'reason' in result ? result.reason : result.errors.map(error => error.message).join(' ')}];
  }));
  const variantOk = (axis: string, value: string) => probe(fam, cq, c => ({...c, variant: {...c.variant, [axis]: value}}));
  const propOk = (axis: string, value: string | boolean) => probe(fam, cq, c => ({...c, props: {...c.props, [axis]: value}}));
  const setFit = editor ? recommend({kind: 'subtoken-set', selected: cq.palette ? [`palette:${cq.palette}`] : []}) : null;
  const setBlocked = new Map((setFit?.ok ? setFit.value.blocked : []).map(b => [b.id, b.blocked.map(x => x.reason).join(' ')]));
  const typeQuery = cqHref('', fam, cq).replace(/^\?/, '');

  const chip = (label: string, href: string, current: boolean, p: {ok: boolean; reason?: string}) => (
    <li key={label}>
      <Link href={href} prefetch={false} replace scroll={false} aria-current={current ? 'true' : undefined} aria-disabled={!p.ok || undefined} title={p.ok ? undefined : p.reason} data-reason={p.ok ? undefined : p.reason} style={p.ok ? undefined : {opacity: 0.45, pointerEvents: 'none'}} tabIndex={p.ok ? undefined : -1}>{label}{p.ok ? '' : ' (쓸 수 없음)'}</Link>
    </li>
  );
  // Conditional scalar strings use the existing JSON-valued URL contract;
  // array and structured fields retain their established handling.
  const isConditionalString = (type: string) => type.startsWith('string (');
  const isText = (type: string) => type === 'string' || type.startsWith('string[]') || isConditionalString(type);
  const stringFields = Object.entries(fam.content).filter(([, s]) => isText(s.type)).map(([field, s]) => {
    const fallback = fam.example.content[field];
    const value = cq.content[field] ?? fallback;
    const v = Array.isArray(value) ? value.join(' | ') : typeof value === 'string' ? value : String(value ?? '');
    return {name: field, label: `${field}${s.required ? ' (필수)' : ''}`, value: v, hint: s.type.startsWith('string[]') ? '항목을 | 로 구분합니다' : isConditionalString(s.type) ? s.type : undefined, jsonString: isConditionalString(s.type)};
  });
  const nonTextFields = Object.entries(fam.content).filter(([, s]) => !isText(s.type));
  // 목적 컴포넌트(purposeComponent)의 Studio 전달 적합성 판정은 공용 경계 함수를 공유한다.
  const registry = {families: list.value.items, visuals: list.value.visuals.map(v => `family:${v.id}`), palettes: palettes.map(m => m.id), sets: sets.map(m => m.id), types: types.map(m => m.id)};
  return (
    <PageShell eyebrow={`Library · ${group}`} title={fam.label} lead={fam.purpose.split(/(?<=[.다])\s/)[0]}>
      <p className={styles.meta}>{fam.purpose.split(/(?<=[.다])\s/).slice(1).join(' ')}</p>
      <MaterialsNav current="components" compact />
      <p className={styles.meta}><LibraryKindLink kind="purpose-family">다른 목적 컴포넌트 보기</LibraryKindLink> · 맥락 {fam.contexts.join(', ')} · 기반 {fam.children.map(shortId).join(', ')}</p>
      {notes.length ? <div className="note" role="status" data-testid="auto-adjusted">{notes.map(n => <p key={n}>{n}</p>)}</div> : null}

      <PurposeDetailNav tabs={tabs} active={active} />
      <section id="purpose-detail-panel" role="tabpanel" aria-labelledby={'purpose-tab-' + active}>
      {preview ? <div className={editor ? styles.split : undefined}>
        {editor ? <div className={`${styles.controls} ${styles.componentControls}`} data-testid="controls" data-style-scope="purpose-detail">
          <section aria-labelledby="c-visual"><h2 id="c-visual" className={styles.ctlTitle}>시각 패밀리</h2>
            <ul className={styles.chips}>{VISUALS.map(v => chip(VISUAL_LABEL[v] ?? v, here({visual: v}), cq.visual === v, visualOk[v]))}</ul></section>
          {Object.entries(fam.variants).map(([axis, values]) => (
            <section key={axis} aria-label={`변형 ${axis}`}><h2 className={styles.ctlTitle}>{AXIS_LABEL[axis] ?? axis}</h2>
              <ul className={styles.chips} data-axis={`v_${axis}`}>{values.map(v => chip(v, here({variant: {...cq.variant, [axis]: v}}), cq.variant[axis] === v, variantOk(axis, v)))}</ul></section>
          ))}
          {Object.entries(fam.props).map(([axis, values]) => (
            <section key={axis} aria-label={`속성 ${axis}`}><h2 className={styles.ctlTitle}>{AXIS_LABEL[axis] ?? axis}</h2>
              <ul className={styles.chips} data-axis={`p_${axis}`}>{values.map(v => chip(String(v), here({props: {...cq.props, [axis]: v}}), cq.props[axis] === v, propOk(axis, v)))}</ul></section>
          ))}
          <section aria-labelledby="c-materials"><h2 id="c-materials" className={styles.ctlTitle}>색과 서체</h2>
            <QuerySelect id="q-palette" label="팔레트" param="palette" value={cq.palette ?? ''} placeholder="맥락 기본" resets={['set']} options={palettes.map(p => ({value: shortId(p.id), label: p.label}))} />
            <QuerySelect id="q-set" label="서브토큰 세트" param="set" value={cq.set ?? ''} placeholder="맥락 기본" options={sets.map(s => ({value: shortId(s.id), label: s.label, ...(setBlocked.get(s.id) ? {disabled: true, reason: setBlocked.get(s.id)} : {})}))} />
            <PurposeTypeSelect key={`${base}?${typeQuery}`} base={base} query={typeQuery} value={cq.type ?? ''} options={types.map(t => ({value: shortId(t.id), label: t.label}))} />
            <ul className={styles.chips} aria-label="색 모드">{(['light', 'dark'] as const).map(m => chip(m === 'dark' ? '다크' : '라이트', here({mode: m}), cq.mode === m, {ok: true}))}</ul>
          </section>
          <section aria-labelledby="c-content"><h2 id="c-content" className={styles.ctlTitle}>콘텐츠</h2><ContentForm key={JSON.stringify(cq.content)} fields={stringFields} />
            {nonTextFields.length ? <p className={styles.meta} data-testid="non-text-content-fields">{nonTextFields.map(([field, spec]) => `${field} (${spec.type})`).join(', ')} 필드는 이 텍스트 입력에서 수정하지 않습니다. 전달된 JSON 값이나 등록 예시 값을 그대로 사용합니다.</p> : null}
          </section>
        </div> : null}

        <div className={styles.stage}>
          <div className={styles.toolbar}>
            <ul className={styles.chips} aria-label="화면 폭">{([1280, 390] as const).map(d => chip(d === 1280 ? '데스크톱 1280' : '모바일 390', here({device: d}), cq.device === d, {ok: true}))}</ul>
          </div>
          {mainOut?.ok
            ? <div data-testid="main-preview"><Thumb interactive retainOnScroll src={renderSrc(main, {kind: 'components'})} title={`${fam.label} ${cq.visual} 패밀리 ${cq.device}px`} width={cq.device} height={cq.device === 390 ? 640 : 520} /></div>
            : <p className="note" role="alert">{mainOut && !mainOut.ok ? mainOut.errors.map(e => e.message).join(' ') : ''}</p>}
          {exampleRecoverable ? <p><Link href={exampleHref} prefetch={false} scroll={false} className={styles.chipLink} data-testid="restore-registered-example">검증된 등록 예시로 복원</Link>{' '}<span className={styles.meta}>변형·속성·콘텐츠를 등록 예시로 되돌립니다. 색상·서체·모드·화면 폭은 유지합니다.</span></p> : null}
          <p className={styles.meta}>{fam.responsive.behavior}</p>
        </div>
      </div> : null}
      {active === 'overview' ? <><h2 className="section-title">컴포넌트 개요</h2><p>{fam.purpose}</p><p>사용 맥락: {fam.contexts.join(', ')}</p><p>반응형: {fam.responsive.behavior}</p><RelatedMaterials kinds={['family','type-system','palette','subtoken-set']} active={typeof sp.related === 'string' ? sp.related : null} selected={[fam.id,`family:${cq.visual}`,...(cq.palette?[`palette:${cq.palette}`]:[]),...(cq.set?[`subtoken-set:${cq.set}`]:[]),...(cq.type?[`type-system:${cq.type}`]:[])]} context={contextOf(fam)} mode={cq.mode} hrefFor={kind=>{const url=new URL(here(),'http://static-kit.local');if(kind)url.searchParams.set('related',kind);return url.pathname+url.search;}} /><p><Link href={purposeTabHref(cqHref(base, fam, cq), 'playground')} prefetch={false}>Playground에서 직접 편집하기</Link></p></> : null}

      {active === 'variants' ? <><h2 className="section-title">시각 패밀리 비교</h2>
      <p className={styles.meta}>같은 콘텐츠와 재료에서 시각 패밀리만 변경합니다. 지원되지 않는 조합은 Core의 이유를 표시합니다.</p>
      <ul className={specimenStyles.specimenGrid} data-geometry={geometry} data-testid="visual-compare">
        {VISUALS.map(v => {
          const ok = visualOk[v];
          return (
            <li key={v} className={styles.cell} data-visual={v}>
              <h3>{VISUAL_LABEL[v] ?? v}</h3>
              {ok.ok ? <><Thumb src={renderSrc(requestFor(fam, cq, v), {kind: 'components'})} title={`${fam.label} ${v}`} width={cq.device} height={cq.device === 390 ? 640 : 520} /><Link href={purposeTabHref(cqHref(base, fam, cq, {visual: v}), 'playground')} prefetch={false}>Playground에서 사용</Link></> : <p className="note" role="status">{ok.reason}</p>}
            </li>
          );
        })}
      </ul></> : null}
      {['variants', 'states', 'sizes'].includes(active) ? <>
        {purposeSpecimens(fam, active).map(group => <section key={`${group.source}-${group.axis}`}>
          <h2 className="section-title">{AXIS_LABEL[group.axis] ?? group.axis}</h2>
          <ul className={specimenStyles.specimenGrid} data-geometry={geometry}>{group.values.map((value: string | boolean) => {
            const selected = group.source === 'variant' ? {...cq, variant: {...cq.variant, [group.axis]: String(value)}} : {...cq, props: {...cq.props, [group.axis]: value}};
            const verdict = probe(fam, selected, {});
            return <li className={styles.cell} key={String(value)}><h3>{String(value)}</h3>{verdict.ok ? <><Thumb src={renderSrc(requestFor(fam, selected), {kind: 'components'})} title={`${fam.label} ${group.axis} ${value}`} width={cq.device} height={cq.device === 390 ? 640 : 520} /><Link href={purposeTabHref(cqHref(base, fam, selected), 'playground')} prefetch={false}>Playground에서 사용</Link></> : <p className="note">{verdict.reason}</p>}</li>;
          })}</ul>
        </section>)}
        {active === 'states' && fam.states.length ? <p className={styles.meta}>등록된 상태 계약: {fam.states.join(', ')}. 위에서 실제 렌더 축으로 지원되는 상태만 전시합니다.</p> : null}
      </> : null}

      {active === 'code' ? <><h2 className="section-title">코드로 가져가기</h2>
      {mainOut?.ok ? (
        <>
          <ul className={styles.chips} aria-label="내려받기">
            {(['standalone', 'html', 'css', 'manifest'] as const).map(part => <li key={part}><a href={renderSrc(main, {kind: 'components', part, download: true})} download>{{standalone: '완성 HTML 문서', html: 'HTML 조각', css: 'CSS', manifest: 'manifest(JSON)'}[part]}</a></li>)}
          </ul>
          <details className={styles.code}><summary>HTML 조각 보기</summary><pre tabIndex={0}><code data-testid="code-html">{mainOut.value.html}</code></pre></details>
        </>
      ) : <p className="note" role="alert">{mainOut && !mainOut.ok ? mainOut.errors.map(e => e.message).join(' ') : '현재 선택의 코드를 가져올 수 없습니다.'}</p>}{exampleRecoverable ? <p><Link href={exampleHref} prefetch={false} scroll={false} data-testid="restore-registered-example">검증된 등록 예시로 복원</Link>{' '}<span className={styles.meta}>변형·속성·콘텐츠가 등록 예시로 초기화됩니다.</span></p> : null}</> : null}
      {active === 'accessibility' ? <><h2 className="section-title">Accessibility</h2><p>역할: {fam.a11y.role}</p><p>키보드: {fam.a11y.keyboard}</p><p>반응형: {fam.responsive.behavior}</p></> : null}
      {active === 'composition' ? <><h2 className="section-title">Composition</h2><p>기반 구성원: {fam.children.join(', ')}</p><p>사용 맥락: {fam.contexts.join(', ')}</p>{fam.forbidden.length ? <ul>{fam.forbidden.map(rule => <li key={rule.id}>{rule.id}: {rule.why}</li>)}</ul> : null}</> : null}
      {editor || active === 'composition' ? <>
      <h2 className="section-title">이 컴포넌트로 페이지 조립</h2>
      <QuerySelect id="q-purpose-placement" label="페이지 배치 위치" param="placement" value={cq.placement ?? ''} placeholder="자동 배치" options={[{value: SINGLE_AUTO_PLACEMENT, label: '단일 컴포넌트 · 적합한 위치 찾기'}, ...PURPOSE_PLACEMENTS.filter(p => !p.familyId || p.familyId === fam.id).map(p => ({value: p.id, label: p.label}))]} />
      <p className={styles.meta}>단일 컴포넌트의 적합한 위치를 찾거나 직접 지정할 수 있습니다. Core가 실제 페이지 조립을 승인한 위치만 사용하며, 직접 지정한 위치는 자동 대체하지 않습니다.</p>
      {fam.id === 'purpose:navigation.topbar' && here(topbarLandingExampleCQ(cq)) !== here() ? <p><Link href={here(topbarLandingExampleCQ(cq))} prefetch={false} scroll={false} className={styles.chipLink} data-testid="topbar-landing-example">랜딩 페이지용 메뉴 예시 적용</Link>{' '}<span className={styles.meta}>메뉴 링크와 브랜드 링크를 실제 랜딩 페이지 구역에 맞는 예시로 바꾸고 상단 셸을 선택합니다. 다른 선택은 유지합니다.</span></p> : null}
      {fam.id === 'purpose:navigation.drawer' && here(drawerLandingExampleCQ(cq)) !== here() ? <p><Link href={here(drawerLandingExampleCQ(cq))} prefetch={false} scroll={false} className={styles.chipLink} data-testid="drawer-landing-example">랜딩 페이지용 드로어 예시 적용</Link>{' '}<span className={styles.meta}>메뉴 링크를 실제 랜딩 페이지 구역으로 바꾸고 상단 드로어 셸을 선택합니다. 다른 선택은 유지합니다.</span></p> : null}
      {fam.id === 'purpose:navigation.sidebar' && here(sidebarDashboardExampleCQ(cq)) !== here() ? <p><Link href={here(sidebarDashboardExampleCQ(cq))} prefetch={false} scroll={false} className={styles.chipLink} data-testid="sidebar-dashboard-example">대시보드용 사이드바 예시 적용</Link>{' '}<span className={styles.meta}>브랜드·주 메뉴·보조 메뉴 링크를 실제 본문 및 프로젝트 문서로 바꾸고 사이드바 셸을 선택합니다. 다른 선택은 유지합니다.</span></p> : null}
      {fam.id === 'purpose:navigation.collapsible-sidebar' && here(collapsibleSidebarSettingsExampleCQ(cq)) !== here() ? <p><Link href={here(collapsibleSidebarSettingsExampleCQ(cq))} prefetch={false} scroll={false} className={styles.chipLink} data-testid="collapsible-sidebar-settings-example">설정 화면용 접이식 사이드바 예시 적용</Link>{' '}<span className={styles.meta}>메뉴 링크를 실제 본문과 프로젝트 문서로 바꾸고 사이드바 셸을 선택합니다. 다른 선택은 유지합니다.</span></p> : null}
      {fam.id === 'purpose:navigation.bottom' && here(bottomMobileExampleCQ(cq)) !== here() ? <p><Link href={here(bottomMobileExampleCQ(cq))} prefetch={false} scroll={false} className={styles.chipLink} data-testid="bottom-mobile-example">모바일 탐색용 하단 메뉴 예시 적용</Link>{' '}<span className={styles.meta}>실제 본문과 프로젝트 문서 링크를 적용하고 하단 셸을 선택합니다. 고정 여부와 다른 선택은 유지합니다.</span></p> : null}
      <Suspense fallback={<p className={styles.meta} role="status">Studio 전달을 확인하는 중입니다. 선택한 변형·속성·콘텐츠를 유지하고 있습니다.</p>}>
        <PurposeStudioHandoffDisplay
          family={fam}
          cq={cq}
          service={{assembleComponents, assembleDesign}}
          registry={registry}
          visualLabels={VISUAL_LABEL}
          singlePlacementHref={!cq.placement ? here({placement: SINGLE_AUTO_PLACEMENT}) : undefined}
        />
      </Suspense>
      <p className={styles.meta}>맥락 {contextOf(fam)} 기준으로 판정했습니다.</p></> : null}
      </section>
    </PageShell>
  );
}
