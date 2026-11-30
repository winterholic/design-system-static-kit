import Link from 'next/link';
import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {PageShell} from '@/shell/PageShell';
import {Thumb} from '@/features/explore/Thumb';
import {Unavailable} from '@/features/platform/Unavailable';
import {ContentForm, QuerySelect} from '@/features/platform/QueryControls';
import {contextOf, contentOf, cqHref, probe, readCQ, requestFor, VISUALS} from '@/features/platform/component-view.server';
import {resolvePurposeStudioHandoffDisplay} from '@/features/platform/purpose-handoff-display.server.mjs';
import {assembleComponents, assembleDesign, materials, platformReady, purposeFamilies, recommend} from '@/features/platform/platform.server';
import {renderSrc} from '@/features/platform/render-url';
import {readState, requestOf, writeState, type AssembleState} from '@/features/platform/assemble-state';
import {shortId} from '@/features/platform/labels';
import styles from '@/features/platform/platform.module.css';
import {withW6BDiagnostic, w6bMark, w6bMeasure} from '@/features/platform/w6b-diagnostic.server';

type Props = {params: Promise<{group: string; name: string}>; searchParams: Promise<Record<string, string | string[] | undefined>>};
const AXIS_LABEL: Record<string, string> = {layout: '배치', trend: '추세', emphasis: '강조', size: '크기', behavior: '동작', state: '상태', media: '미디어', tone: '톤', density: '밀도'};

export default async function PurposeFamilyPage({params, searchParams}: Props) {
  const requestId = (await headers()).get('x-w6b-diag-id');
  const {group, name} = await params;
  const sp = await searchParams;
  return withW6BDiagnostic(requestId, () => {
  w6bMark('page-enter', {group, name});
  const ready = w6bMeasure('platform-ready', () => platformReady(), value => ({ready: value}));
  if (!ready) return <PageShell eyebrow="Components" title="컴포넌트"><Unavailable what="컴포넌트 비교" /></PageShell>;
  const list = w6bMeasure('purpose-registry', () => purposeFamilies(), value => ({ok: value.ok, count: value.ok ? value.value.items.length : 0}));
  if (!list.ok) return <PageShell eyebrow="Components" title="컴포넌트"><Unavailable what="목적 패밀리" requires={'listPlatformMaterials({kind: "purpose-family"}) 목적 패밀리 기록'} /></PageShell>;
  // 시각 패밀리 이름은 Core 재료 기록에서 읽는다. 화면에 고정 이름표를 두면 Core가 패밀리를 늘릴 때 빈 칩·빈 제목이 생긴다.
  const VISUAL_LABEL: Record<string, string> = Object.fromEntries(list.value.visuals.map(v => [v.id, v.label]));
  const fam = list.value.items.find(f => f.id === `purpose:${group}.${name}`);
  if (!fam) notFound();
  const base = `/components/purpose/${group}/${name}`;
  const palettes = materials('palette'), sets = materials('subtoken-set'), types = materials('type-system');
  const cq = readCQ(sp, fam, {visuals: list.value.visuals.map(v => `family:${v.id}`), palettes: palettes.map(m => m.id), sets: sets.map(m => m.id), types: types.map(m => m.id)});
  const notes: string[] = [];
  const here = (patch = {}) => cqHref(base, fam, cq, patch);

  // 선택지 판정: 값 하나씩 바꿔 서비스에 시험 렌더하고, 거부되면 비활성과 이유를 보인다(조합이 금지된 값도 여기서 걸린다).
  const visualOk = w6bMeasure('visual-probes', () => Object.fromEntries(VISUALS.map((v, index) => [v, w6bMeasure(`visual-probe-${index + 1}`, () => probe(fam, cq, {visual: v}), result => ({ok: result.ok}))])), values => ({count: Object.keys(values).length}));
  let variantProbeCount = 0;
  let propProbeCount = 0;
  const variantOk = (axis: string, value: string) => {
    const index = ++variantProbeCount;
    return w6bMeasure(`attribute-variant-probe-${index}`, () => probe(fam, cq, c => ({...c, variant: {...c.variant, [axis]: value}})), result => ({ok: result.ok}));
  };
  const propOk = (axis: string, value: string) => {
    const index = ++propProbeCount;
    return w6bMeasure(`attribute-prop-probe-${index}`, () => probe(fam, cq, c => ({...c, props: {...c.props, [axis]: value}})), result => ({ok: result.ok}));
  };
  const setFit = w6bMeasure('set-recommendation', () => recommend({kind: 'subtoken-set', selected: cq.palette ? [`palette:${cq.palette}`] : []}), value => ({ok: value.ok}));
  const setBlocked = new Map((setFit.ok ? setFit.value.blocked : []).map(b => [b.id, b.blocked.map(x => x.reason).join(' ')]));
  let typeProbeCount = 0;
  const typeProbe = (id: string) => w6bMeasure(`typography-probe-${++typeProbeCount}`, () => probe(fam, cq, {type: shortId(id)}), result => ({ok: result.ok}));

  const main = requestFor(fam, cq);
  const mainOut = w6bMeasure('detail-main-assemble', () => assembleComponents(main), value => ({ok: value.ok}));
  const chip = (label: string, href: string, current: boolean, p: {ok: boolean; reason?: string}) => (
    <li key={label}>
      <Link href={href} replace scroll={false} aria-current={current ? 'true' : undefined} aria-disabled={!p.ok || undefined} title={p.ok ? undefined : p.reason} data-reason={p.ok ? undefined : p.reason} style={p.ok ? undefined : {opacity: 0.45, pointerEvents: 'none'}} tabIndex={p.ok ? undefined : -1}>{label}{p.ok ? '' : ' (쓸 수 없음)'}</Link>
    </li>
  );
  const stringFields = Object.entries(fam.content).filter(([, s]) => s.type === 'string' || s.type.startsWith('string[]')).map(([field, s]) => {
    const fallback = fam.example.content[field];
    const value = cq.content[field] ?? fallback;
    const v = Array.isArray(value) ? value.join(' | ') : typeof value === 'string' ? value : String(value ?? '');
    return {name: field, label: `${field}${s.required ? ' (필수)' : ''}`, value: v, hint: s.type.startsWith('string[]') ? '항목을 | 로 구분합니다' : undefined};
  });
  const nonTextFields = Object.entries(fam.content).filter(([, s]) => s.type !== 'string' && !s.type.startsWith('string[]'));
  // 목적 컴포넌트(purposeComponent)의 Studio 전달 적합성 판정은 공용 경계 함수를 공유한다.
  const registry = {families: list.value.items, visuals: list.value.visuals.map(v => `family:${v.id}`), palettes: palettes.map(m => m.id), sets: sets.map(m => m.id), types: types.map(m => m.id)};
  const {handoff, handoffReason} = w6bMeasure('studio-handoff', () => resolvePurposeStudioHandoffDisplay({
    family: fam,
    cq,
    service: {assembleComponents, assembleDesign},
    registry,
  }), value => ({handoff: Boolean(value.handoff)}));

  const tree = (
    <PageShell eyebrow={`Components · ${group}`} title={fam.label} lead={fam.purpose.split(/(?<=[.다])\s/)[0]}>
      <p className={styles.meta}>{fam.purpose.split(/(?<=[.다])\s/).slice(1).join(' ')}</p>
      <p className={styles.meta}><Link href="/components">컴포넌트 목록</Link> · 맥락 {fam.contexts.join(', ')} · 기반 {fam.children.map(shortId).join(', ')}</p>
      {notes.length ? <div className="note" role="status" data-testid="auto-adjusted">{notes.map(n => <p key={n}>{n}</p>)}</div> : null}

      <div className={styles.split}>
        <div className={`${styles.controls} ${styles.componentControls}`} data-testid="controls" data-style-scope="purpose-detail">
          <section aria-labelledby="c-visual"><h2 id="c-visual" className={styles.ctlTitle}>시각 패밀리</h2>
            <ul className={styles.chips}>{VISUALS.map(v => chip(VISUAL_LABEL[v] ?? v, here({visual: v}), cq.visual === v, visualOk[v]))}</ul></section>
          {Object.entries(fam.variants).map(([axis, values]) => (
            <section key={axis} aria-label={`변형 ${axis}`}><h2 className={styles.ctlTitle}>{AXIS_LABEL[axis] ?? axis}</h2>
              <ul className={styles.chips} data-axis={`v_${axis}`}>{values.map(v => chip(v, here({variant: {...cq.variant, [axis]: v}}), cq.variant[axis] === v, variantOk(axis, v)))}</ul></section>
          ))}
          {Object.entries(fam.props).map(([axis, values]) => (
            <section key={axis} aria-label={`속성 ${axis}`}><h2 className={styles.ctlTitle}>{AXIS_LABEL[axis] ?? axis}</h2>
              <ul className={styles.chips} data-axis={`p_${axis}`}>{values.map(v => chip(v, here({props: {...cq.props, [axis]: v}}), cq.props[axis] === v, propOk(axis, v)))}</ul></section>
          ))}
          <section aria-labelledby="c-materials"><h2 id="c-materials" className={styles.ctlTitle}>색과 서체</h2>
            <QuerySelect id="q-palette" label="팔레트" param="palette" value={cq.palette ?? ''} placeholder="맥락 기본" resets={['set']} options={palettes.map(p => ({value: shortId(p.id), label: p.label}))} />
            <QuerySelect id="q-set" label="서브토큰 세트" param="set" value={cq.set ?? ''} placeholder="맥락 기본" options={sets.map(s => ({value: shortId(s.id), label: s.label, ...(setBlocked.get(s.id) ? {disabled: true, reason: setBlocked.get(s.id)} : {})}))} />
            <QuerySelect id="q-type" label="타이포 시스템" param="type" value={cq.type ?? ''} placeholder="맥락 기본" options={types.map(t => { const p = typeProbe(t.id); return {value: shortId(t.id), label: t.label, ...(p.ok ? {} : {disabled: true, reason: p.reason})}; })} />
            <ul className={styles.chips} aria-label="색 모드">{(['light', 'dark'] as const).map(m => chip(m === 'dark' ? '다크' : '라이트', here({mode: m}), cq.mode === m, {ok: true}))}</ul>
          </section>
          <section aria-labelledby="c-content"><h2 id="c-content" className={styles.ctlTitle}>콘텐츠</h2><ContentForm key={JSON.stringify(cq.content)} fields={stringFields} />
            {nonTextFields.length ? <p className={styles.meta} data-testid="non-text-content-fields">{nonTextFields.map(([field, spec]) => `${field} (${spec.type})`).join(', ')} 필드는 이 텍스트 입력에서 수정하지 않습니다. 전달된 JSON 값이나 등록 예시 값을 그대로 사용합니다.</p> : null}
          </section>
        </div>

        <div className={styles.stage}>
          <div className={styles.toolbar}>
            <ul className={styles.chips} aria-label="화면 폭">{([1280, 390] as const).map(d => chip(d === 1280 ? '데스크톱 1280' : '모바일 390', here({device: d}), cq.device === d, {ok: true}))}</ul>
          </div>
          {mainOut.ok
            ? <div data-testid="main-preview"><Thumb interactive src={renderSrc(main, {kind: 'components'})} title={`${fam.label} ${cq.visual} 패밀리 ${cq.device}px`} width={cq.device} height={cq.device === 390 ? 640 : 520} /></div>
            : <p className="note" role="alert">{mainOut.errors.map(e => e.message).join(' ')}</p>}
          <p className={styles.meta}>{fam.responsive.behavior}</p>
        </div>
      </div>

      <h2 className="section-title">시각 패밀리 비교</h2>
      <ul className={styles.grid} data-cols="3" data-testid="visual-compare">
        {VISUALS.map(v => {
          const ok = visualOk[v];
          return (
            <li key={v} className={styles.cell} data-visual={v}>
              <h3>{VISUAL_LABEL[v] ?? v}</h3>
              {ok.ok ? <Thumb src={renderSrc(requestFor(fam, cq, v), {kind: 'components'})} title={`${fam.label} ${v}`} width={cq.device} height={cq.device === 390 ? 640 : 520} /> : <p className="note" role="status">{ok.reason}</p>}
            </li>
          );
        })}
      </ul>

      <h2 className="section-title">코드로 가져가기</h2>
      {mainOut.ok ? (
        <>
          <ul className={styles.chips} aria-label="내려받기">
            {(['standalone', 'html', 'css', 'manifest'] as const).map(part => <li key={part}><a href={renderSrc(main, {kind: 'components', part, download: true})} download>{{standalone: '완성 HTML 문서', html: 'HTML 조각', css: 'CSS', manifest: 'manifest(JSON)'}[part]}</a></li>)}
          </ul>
          <details className={styles.code}><summary>HTML 조각 보기</summary><pre tabIndex={0}><code data-testid="code-html">{mainOut.value.html}</code></pre></details>
        </>
      ) : null}

      <h2 className="section-title">이 컴포넌트로 페이지 조립</h2>
      {handoff
        ? <p><Link href={handoff.href} className={styles.chipLink} data-testid="to-assemble">Studio에서 페이지로 조립하기</Link> <span className={styles.meta}>{handoff.pagePurpose.label}에 {fam.id} · {VISUAL_LABEL[cq.visual] ?? cq.visual} 선택을 전달합니다.</span></p>
        : <p className="note" data-testid="assemble-pending">{handoffReason ?? '이 목적 패밀리와 맞는 페이지 유형을 찾지 못했습니다.'} 선택한 변형·속성·콘텐츠는 바꾸지 않았습니다.</p>}
      <p className={styles.meta}>맥락 {contextOf(fam)} 기준으로 판정했습니다.</p>
    </PageShell>
  );
  w6bMark('page-render-ready', {variantProbeCount, propProbeCount});
  return tree;
  });
}
