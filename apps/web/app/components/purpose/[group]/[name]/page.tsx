import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Suspense} from 'react';
import {PageShell} from '@/shell/PageShell';
import {Thumb} from '@/features/explore/Thumb';
import {Unavailable} from '@/features/platform/Unavailable';
import {ContentForm, QuerySelect} from '@/features/platform/QueryControls';
import {contextOf, contentOf, cqHref, probe, readCQ, requestFor, VISUALS} from '@/features/platform/component-view.server';
import {PurposeStudioHandoffDisplay} from '@/features/platform/PurposeStudioHandoffDisplay';
import {assembleComponents, assembleDesign, materials, platformReady, purposeFamilies, recommend} from '@/features/platform/platform.server';
import {renderSrc} from '@/features/platform/render-url';
import {readState, requestOf, writeState, type AssembleState} from '@/features/platform/assemble-state';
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
  const here = (patch = {}) => cqHref(base, fam, cq, patch);

  // 선택지 판정: 값 하나씩 바꿔 서비스에 시험 렌더하고, 거부되면 비활성과 이유를 보인다(조합이 금지된 값도 여기서 걸린다).
  // Render the selected component first so the current visual/variant/prop probes
  // can reuse its exact verdict. Keep complete outputs for visual comparison cards.
  const main = requestFor(fam, cq);
  const mainOut = assembleComponents(main);
  const visualOk = Object.fromEntries(VISUALS.map(v => {
    const result = v === cq.visual ? mainOut : assembleComponents(requestFor(fam, cq, v));
    return [v, result.ok ? {ok: true as const} : {ok: false as const, reason: result.errors.map(error => error.message).join(' ')}];
  }));
  const variantOk = (axis: string, value: string) => probe(fam, cq, c => ({...c, variant: {...c.variant, [axis]: value}}));
  const propOk = (axis: string, value: string | boolean) => probe(fam, cq, c => ({...c, props: {...c.props, [axis]: value}}));
  const setFit = recommend({kind: 'subtoken-set', selected: cq.palette ? [`palette:${cq.palette}`] : []});
  const setBlocked = new Map((setFit.ok ? setFit.value.blocked : []).map(b => [b.id, b.blocked.map(x => x.reason).join(' ')]));
  const typeProbe = (id: string) => probe(fam, cq, {type: shortId(id)});

  const chip = (label: string, href: string, current: boolean, p: {ok: boolean; reason?: string}) => (
    <li key={label}>
      <Link href={href} prefetch={false} replace scroll={false} aria-current={current ? 'true' : undefined} aria-disabled={!p.ok || undefined} title={p.ok ? undefined : p.reason} data-reason={p.ok ? undefined : p.reason} style={p.ok ? undefined : {opacity: 0.45, pointerEvents: 'none'}} tabIndex={p.ok ? undefined : -1}>{label}{p.ok ? '' : ' (쓸 수 없음)'}</Link>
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
  return (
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
              <ul className={styles.chips} data-axis={`p_${axis}`}>{values.map(v => chip(String(v), here({props: {...cq.props, [axis]: v}}), cq.props[axis] === v, propOk(axis, v)))}</ul></section>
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
      <QuerySelect id="q-purpose-placement" label="페이지 배치 위치" param="placement" value={cq.placement ?? ''} placeholder="자동 배치" options={[{value: SINGLE_AUTO_PLACEMENT, label: '단일 컴포넌트 · 적합한 위치 찾기'}, ...PURPOSE_PLACEMENTS.map(p => ({value: p.id, label: p.label}))]} />
      <p className={styles.meta}>단일 컴포넌트의 적합한 위치를 찾거나 직접 지정할 수 있습니다. Core가 실제 페이지 조립을 승인한 위치만 사용하며, 직접 지정한 위치는 자동 대체하지 않습니다.</p>
      <Suspense fallback={<p className={styles.meta} role="status">Studio 전달을 확인하는 중입니다. 선택한 변형·속성·콘텐츠를 유지하고 있습니다.</p>}>
        <PurposeStudioHandoffDisplay
          family={fam}
          cq={cq}
          service={{assembleComponents, assembleDesign}}
          registry={registry}
          visualLabels={VISUAL_LABEL}
        />
      </Suspense>
      <p className={styles.meta}>맥락 {contextOf(fam)} 기준으로 판정했습니다.</p>
    </PageShell>
  );
}
