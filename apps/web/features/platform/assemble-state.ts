// 조립 흐름의 상태 = 조립 요청의 짧은 표기. 주소(쿼리)와 요청(재료 id 접두)을 오간다. Materials·Components 의 "Studio에서 쓰기" 가 같은 표기를 쓴다.
import type {AssembleRequest, PurposeFamily} from './types';
import {PURPOSES} from './labels';
import {patternOfLayout} from './material-library.mjs';

export type AssembleState = {
  purpose: string | null; style: string | null; palette: string | null; set: string | null; type: string | null; family: string | null;
  mode: 'light' | 'dark' | null; step: Step;
  /** Components 에서 넘어온 기반 컴포넌트(짧은 id)와 시각 패밀리, 카드 제목. 페이지 슬롯에 3개로 놓는다(격자는 2칸 이상). */
  component: string | null; cvisual: string | null; ctitle: string | null;
  /** Purpose detail selection passed through Studio to Core components[]. */
  purposeComponent: string | null; pvisual: string | null;
  pvariant: Record<string, string>; pprops: Record<string, string>; pcontent: Record<string, unknown>;
  shell: string | null; width: string | null; density: string | null; device: 390 | 1280;
  /** 선택된 Core 레이아웃과 상태 패턴. URL에서 복원해 조립 요청에 그대로 전달한다. */
  layout: string | null; state: string | null;
  /** 표면·모션·배경·미디어 재료(짧은 id)와 상태 패턴(`슬롯.짧은id`). 스타일 맥락이 고르는 값을 직접 정한다. */
  surface: string | null; motion: string | null; background: string | null; media: string | null; spat: string | null;
  /** 사용자가 고친 콘텐츠(이름·제목·소개). 요청의 content 로 들어간다. */
  content: Record<string, string>;
  /** 다른 페이지 유형으로 바꾸기 전 확인을 기다리는 값 */
  pending: string | null;
};
export const CONTENT_FIELDS = [['name', '서비스 이름'], ['title', '제목'], ['lead', '소개 문장']] as const;
export const STEPS = ['purpose', 'direction', 'compare', 'swap', 'content', 'export'] as const;
export type Step = (typeof STEPS)[number];
export const STEP_LABEL: Record<Step, string> = {purpose: '페이지 유형', direction: '디자인 방향', compare: '후보 비교', swap: '재료 교체', content: '콘텐츠', export: '내보내기'};

const ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const pick = (q: URLSearchParams, key: string) => { const v = q.get(key); return v && ID.test(v) ? v : null; };
const readAxes = (q: URLSearchParams, prefix: string, axes: Record<string, string[]>) => Object.fromEntries(Object.entries(axes).flatMap(([axis, values]) => {
  const v = q.get(`${prefix}${axis}`);
  return v && values.includes(v) ? [[axis, v]] : [];
}));
export type PurposeHandoffRegistry = {families: PurposeFamily[]; visuals: string[]; palettes: string[]; sets: string[]; types: string[]};

export function readState(q: URLSearchParams, registry?: PurposeHandoffRegistry): AssembleState {
  const purpose = pick(q, 'purpose');
  const step = q.get('step') as Step | null;
  const mode = q.get('mode');
  const purposeComponent = pick(q, 'pcid');
  const purposeFamily = registry?.families.find(f => f.id === `purpose:${purposeComponent}`);
  const requestedVisual = pick(q, 'pcvisual');
  const pcontent: Record<string, unknown> = {};
  if (purposeFamily) for (const [field, spec] of Object.entries(purposeFamily.content)) {
    const value = q.get(`pc_${field}`);
    if (spec.type === 'string' && value !== null && value.length <= 200) pcontent[field] = value;
    if ((spec.type === 'string[]' || spec.type === 'number[]') && value !== null && value.length <= 2000) {
      try {
        const items: unknown = JSON.parse(value);
        if (Array.isArray(items) && items.length <= 20 && (spec.type === 'string[]'
          ? items.every(x => typeof x === 'string' && x.length <= 200)
          : items.every(x => typeof x === 'number' && Number.isFinite(x)))) pcontent[field] = items;
      } catch { /* invalid arrays are dropped at the URL boundary */ }
    }
  }
  return {
    purpose: PURPOSES.some(p => p.id === purpose) ? purpose : null,
    style: pick(q, 'style'), palette: registry ? (pick(q, 'palette') && registry.palettes.includes(`palette:${pick(q, 'palette')}`) ? pick(q, 'palette') : null) : pick(q, 'palette'),
    set: registry ? (pick(q, 'set') && registry.sets.includes(`subtoken-set:${pick(q, 'set')}`) ? pick(q, 'set') : null) : pick(q, 'set'),
    type: registry ? (pick(q, 'type') && registry.types.includes(`type-system:${pick(q, 'type')}`) ? pick(q, 'type') : null) : pick(q, 'type'), family: pick(q, 'family'),
    mode: mode === 'dark' || mode === 'light' ? mode : null,
    surface: pick(q, 'surface'), motion: pick(q, 'motion'), background: pick(q, 'background'), media: pick(q, 'media'),
    spat: /^(empty|loading|error|success)\.[a-z0-9-]{1,40}$/.test(q.get('spat') ?? '') ? q.get('spat') : null,
    shell: pick(q, 'shell'), width: pick(q, 'width'), density: pick(q, 'density'), device: q.get('device') === '390' ? 390 : 1280,
    layout: pick(q, 'layout'),
    state: /^(empty|loading|error|success)-[a-z0-9-]{1,40}$/.test(q.get('state') ?? '') ? q.get('state') : null,
    content: Object.fromEntries(CONTENT_FIELDS.flatMap(([f]) => { const v = q.get(`c_${f}`); return v && v.length <= 200 ? [[f, v]] : []; })),
    pending: PURPOSES.some(p => p.id === q.get('pending')) ? q.get('pending') : null,
    component: pick(q, 'component'), cvisual: pick(q, 'cvisual'), ctitle: (q.get('ctitle') ?? '').slice(0, 40) || null,
    purposeComponent: purposeFamily ? purposeComponent : null,
    pvisual: purposeFamily && requestedVisual && registry!.visuals.includes(`family:${requestedVisual}`) ? requestedVisual : null,
    pvariant: purposeFamily ? readAxes(q, 'pcv_', purposeFamily.variants) : {},
    pprops: purposeFamily ? readAxes(q, 'pcp_', purposeFamily.props) : {}, pcontent,
    step: step && (STEPS as readonly string[]).includes(step) ? step : 'purpose',
  };
}

export function writeState(state: Partial<AssembleState>): string {
  const q = new URLSearchParams();
  for (const key of ['purpose', 'style', 'palette', 'set', 'type', 'family', 'mode', 'component', 'cvisual', 'ctitle', 'shell', 'width', 'density', 'layout', 'state', 'pending', 'surface', 'motion', 'background', 'media', 'spat'] as const) if (state[key]) q.set(key, state[key]!);
  if (state.purposeComponent) q.set('pcid', state.purposeComponent);
  if (state.pvisual) q.set('pcvisual', state.pvisual);
  if (state.device === 390) q.set('device', '390');
  for (const [f, v] of Object.entries(state.content ?? {})) q.set(`c_${f}`, v);
  for (const [axis, v] of Object.entries(state.pvariant ?? {})) q.set(`pcv_${axis}`, v);
  for (const [axis, v] of Object.entries(state.pprops ?? {})) q.set(`pcp_${axis}`, v);
  for (const [field, v] of Object.entries(state.pcontent ?? {})) {
    const encoded = typeof v === 'string' ? v : JSON.stringify(v);
    if (encoded.length <= 2000) q.set(`pc_${field}`, encoded);
  }
  if (state.step && state.step !== 'purpose') q.set('step', state.step);
  const s = q.toString();
  return '/studio/assemble' + (s ? `?${s}` : '');
}

/** 요청에 쓰는 재료 id(접두 붙임). */
export function requestOf(state: AssembleState, candidates = 1): AssembleRequest | null {
  const content = contentRequest(state.purpose, state.content);
  if (!state.purpose) return null;
  return {
    purpose: state.purpose, candidates,
    ...(state.style ? {styleContext: `style-context:${state.style}`} : {}),
    ...(state.palette ? {palette: `palette:${state.palette}`} : {}),
    ...(state.set ? {subtokenSet: `subtoken-set:${state.set}`} : {}),
    ...(state.type ? {typeSystem: `type-system:${state.type}`} : {}),
    ...(state.family ? {families: [`family:${state.family}`]} : {}),
    ...(state.mode ? {mode: state.mode} : {}),
    ...(state.layout ? {pattern: patternOfLayout(state.layout)} : {}),
    ...(state.surface ? {surface: `surface:${state.surface}`} : {}), ...(state.motion ? {motion: `motion:${state.motion}`} : {}),
    ...(state.background ? {background: `background:${state.background}`} : {}), ...(state.media ? {media: `media:${state.media}`} : {}),
    ...(state.spat ? {states: {[state.spat.split('.')[0]]: `state-pattern:${state.spat.slice(state.spat.indexOf('.') + 1)}`}} : {}),
    ...(state.state ? {states: {[state.state.split('-')[0]]: `state-pattern:${state.state}`}} : {}),
    ...(state.shell ? {shell: state.shell} : {}), ...(state.width ? {width: state.width} : {}), ...(state.density ? {density: state.density} : {}),
    ...(state.purposeComponent ? {components: [1, 2, 3].map(n => ({purpose: `purpose:${state.purposeComponent}`, id: `purpose-${n}`, ...(state.pvisual ? {family: `family:${state.pvisual}`} : {}), ...(Object.keys(state.pvariant).length ? {variant: state.pvariant} : {}), ...(Object.keys(state.pprops).length ? {props: state.pprops} : {}), content: state.pcontent}))} : state.component ? {components: [1, 2, 3].map(n => ({base: `base-component:${state.component}`, ...(state.cvisual ? {family: `family:${state.cvisual}`} : {}), content: {id: `c${n}`, title: `${state.ctitle ?? '카드'} ${n}`, body: `${state.ctitle ?? '카드'} ${n} 내용`}}))} : {}),
    ...(content && Object.keys(content).length ? {content} : {}),
  };
}

/** Apply the same single query-field update as SwapSelect's URL navigation before building a probe request. */
export function withQueryChoice(state: AssembleState, key: string, value: string | null | undefined): AssembleState {
  const queryFields = ['style', 'palette', 'set', 'type', 'family', 'mode', 'component', 'cvisual', 'ctitle', 'shell', 'width', 'density', 'layout', 'state', 'surface', 'motion', 'background', 'media', 'spat'] as const;
  if (!(queryFields as readonly string[]).includes(key)) return state;
  return {...state, [key]: value || null};
}

/** Explore 비교에서 레지스트리 id 하나만 바꾼 새 조립 상태를 만든다. 나머지 필터 축은 보존한다. */
export function withMaterialChoice(state: AssembleState, axis: string, id: string): AssembleState {
  const prefixes: Record<string, string> = {
    palette: 'palette:', set: 'subtoken-set:', type: 'type-system:', family: 'family:', style: 'style-context:', layout: 'layout:',
    component: 'base-component:', surface: 'surface:', motion: 'motion:', background: 'background:', spacing: 'spacing:',
    media: 'media:', state: 'state-pattern:', density: 'axis-value:density.', shell: 'axis-value:shell.', width: 'axis-value:width.',
  };
  const field = axis === 'mode' ? 'mode' : axis === 'spacing' ? 'density' : axis;
  const prefix = prefixes[axis];
  if (!['mode', ...Object.keys(prefixes)].includes(axis)) return state;
  const value = prefix ? (id.startsWith(prefix) ? id.slice(prefix.length) : '') : id;
  if (!value || (axis === 'mode' && value !== 'light' && value !== 'dark')) return state;
  return {...state, [field]: value};
}

/** 편집한 문구를 조립 요청의 content 로 옮긴다. 소개 문장은 문서·에디토리얼 유형이 lead, 나머지는 description 이다. */
export function contentRequest(purpose: string | null, edited: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (edited.name) out.name = edited.name;
  if (edited.title) out.title = edited.title;
  if (edited.lead) out[purpose === 'editorial-docs' ? 'lead' : 'description'] = edited.lead;
  return out;
}
