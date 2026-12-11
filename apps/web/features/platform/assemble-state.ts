// 조립 흐름의 상태 = 조립 요청의 짧은 표기. 주소(쿼리)와 요청(재료 id 접두)을 오간다. Materials·Components 의 "Studio에서 쓰기" 가 같은 표기를 쓴다.
import type {AssembleRequest, PurposeFamily} from './types';
import {PURPOSES} from './labels.mjs';
import {patternOfLayout, purposePlacementOf} from './material-library.mjs';
import {SCENARIOS} from './type-scenarios.mjs';

export type AssembleState = {
  purpose: string | null; domainContext: string | null; style: string | null; palette: string | null; set: string | null; type: string | null; family: string | null; typeScenario: keyof typeof SCENARIOS | null;
  mode: 'light' | 'dark' | null; step: Step;
  /** Omission preserves the original renderer. Explicit values, including invalid ones, reach Core. */
  renderRevision?: string;
  /** Components 에서 넘어온 기반 컴포넌트(짧은 id)와 시각 패밀리, 카드 제목. 페이지 슬롯에 3개로 놓는다(격자는 2칸 이상). */
  component: string | null; cvisual: string | null; ctitle: string | null;
  /** Purpose detail selection passed through Studio to Core components[]. */
  purposeComponent: string | null; purposeSlot: string | null; pvisual: string | null;
  pvariant: Record<string, string>; pprops: Record<string, string | boolean>; pcontent: Record<string, unknown>; pcontentIssues: string[];
  shell: string | null; width: string | null; density: string | null; device: 390 | 1280;
  /** 선택된 Core 레이아웃과 상태 패턴. URL에서 복원해 조립 요청에 그대로 전달한다. */
  layout: string | null; state: string | null;
  /** 표면·모션·배경·미디어 재료(짧은 id)와 상태 패턴(`슬롯.짧은id`). 스타일 맥락이 고르는 값을 직접 정한다. */
  surface: string | null; motion: string | null; background: string | null; media: string | null; spat: string | null;
  /** 사용자가 고친 콘텐츠(이름·제목·소개). 요청의 content 로 들어간다. */
  content: Record<string, string>;
  chartPreset?: string | null; chartData?: string | null; chartList?: string | null;
  /** 다른 페이지 유형으로 바꾸기 전 확인을 기다리는 값 */
  pending: string | null;
};
export const CONTENT_FIELDS = [['name', '서비스 이름'], ['title', '제목'], ['lead', '소개 문장']] as const;
export const STEPS = ['purpose', 'direction', 'compare', 'swap', 'content', 'export'] as const;
export type Step = (typeof STEPS)[number];
export const STEP_LABEL: Record<Step, string> = {purpose: '페이지 유형', direction: '디자인 방향', compare: '후보 비교', swap: '재료 교체', content: '콘텐츠', export: '내보내기'};

const ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const PURPOSE_CONTENT_VALUE_LIMIT = 2000;
const PURPOSE_CONTENT_URL_LIMIT = 12000;
const pick = (q: URLSearchParams, key: string) => { const v = q.get(key); return v && ID.test(v) ? v : null; };
const readAxes = <T extends string | boolean>(q: URLSearchParams, prefix: string, axes: Record<string, T[]>) => Object.fromEntries(Object.entries(axes).flatMap(([axis, values]) => {
  const raw = q.get(`${prefix}${axis}`);
  if (raw === null) return [];
  const value = values.find(candidate => String(candidate) === raw);
  return value === undefined ? [] : [[axis, value]];
}));
export type PurposeHandoffRegistry = {families: PurposeFamily[]; visuals: string[]; palettes: string[]; sets: string[]; types: string[]};

export function readState(q: URLSearchParams, registry?: PurposeHandoffRegistry): AssembleState {
  const purpose = pick(q, 'purpose');
  const step = q.get('step') as Step | null;
  const mode = q.get('mode');
  const purposeComponent = pick(q, 'pcid');
  const purposeFamily = registry?.families.find(f => f.id === `purpose:${purposeComponent}`);
  const structuredPurposeContent = q.get('pcv') === '1';
  const requestedVisual = pick(q, 'pcvisual');
  const pcontent: Record<string, unknown> = {};
  const pcontentIssues: string[] = [];
  const serializedIssues = q.get('pc_error');
  if (serializedIssues) pcontentIssues.push(serializedIssues.slice(0, 500));
  const keepContent = (field: string, value: unknown, maxStringLength = 200) => {
    if (typeof value === 'string' && value.length > maxStringLength) {
      pcontentIssues.push(`${field}: 문자열이 ${maxStringLength}자를 넘어 전달하지 않았습니다.`);
      return;
    }
    pcontent[field] = value;
  };
  if (purposeFamily) for (const [field, spec] of Object.entries(purposeFamily.content)) {
    const value = q.get(`pc_${field}`);
    if (value === null) continue;
    if (value.length > PURPOSE_CONTENT_VALUE_LIMIT) {
      pcontentIssues.push(`${field}: URL 값이 ${PURPOSE_CONTENT_VALUE_LIMIT}자를 넘어 전달하지 않았습니다.`);
      continue;
    }
    if (structuredPurposeContent) {
      try {
        const decoded: unknown = JSON.parse(value);
        if (spec.type.startsWith('string[]')) {
          if (Array.isArray(decoded) && decoded.length <= 20 && decoded.every(x => typeof x === 'string' && x.length <= 200)) keepContent(field, decoded, PURPOSE_CONTENT_VALUE_LIMIT);
          else pcontentIssues.push(`${field}: 등록 스키마 ${spec.type} 배열은 최대 20개이며 각 문자열은 200자 이하여야 합니다.`);
        } else keepContent(field, decoded);
      } catch {
        pcontentIssues.push(`${field}: 구조화 값이 올바른 JSON이 아니어서 전달하지 않았습니다.`);
      }
    } else if (spec.type === 'string') {
      keepContent(field, value);
    } else if (spec.type === 'string[]') {
      // Legacy detail URLs wrote strings as plain query values and string arrays as JSON text.
      try {
        const decoded: unknown = JSON.parse(value);
        if (Array.isArray(decoded) && decoded.length <= 20 && decoded.every(x => typeof x === 'string' && x.length <= 200)) keepContent(field, decoded, PURPOSE_CONTENT_VALUE_LIMIT);
        else if (Array.isArray(decoded)) pcontentIssues.push(`${field}: 등록 스키마 ${spec.type} 배열은 최대 20개이며 각 문자열은 200자 이하여야 합니다.`);
        else pcontentIssues.push(`${field}: 등록 스키마 ${spec.type} 값은 배열이어야 합니다.`);
      } catch { pcontentIssues.push(`${field}: 등록 스키마 ${spec.type} 값이 올바른 JSON 배열이 아닙니다.`); }
    } else {
      // Older URLs stored primitive strings verbatim and other values as JSON.
      const exampleValue = purposeFamily.example?.content?.[field];
      const numericUnion = /(?:^|\s|\|)number(?:\b|\s|\()/i.test(spec.type);
      if (typeof exampleValue === 'string' && !numericUnion) keepContent(field, value);
      else {
        try { keepContent(field, JSON.parse(value)); }
        catch { keepContent(field, value); }
      }
    }
  }
  if (purposeFamily) for (const key of q.keys()) if (key.startsWith('pc_') && key !== 'pc_error' && !Object.hasOwn(purposeFamily.content, key.slice(3))) {
    pcontentIssues.push(`${key.slice(3)}: ${purposeFamily.id}에 등록되지 않은 콘텐츠 필드입니다.`);
  }
  return {
    purpose: PURPOSES.some(p => p.id === purpose) ? purpose : null,
    domainContext: pick(q, 'domainContext'),
    typeScenario: Object.hasOwn(SCENARIOS, q.get('typeScenario') ?? '') ? q.get('typeScenario') as keyof typeof SCENARIOS : null,
    style: pick(q, 'style'), palette: registry ? (pick(q, 'palette') && registry.palettes.includes(`palette:${pick(q, 'palette')}`) ? pick(q, 'palette') : null) : pick(q, 'palette'),
    set: registry ? (pick(q, 'set') && registry.sets.includes(`subtoken-set:${pick(q, 'set')}`) ? pick(q, 'set') : null) : pick(q, 'set'),
    type: registry ? (pick(q, 'type') && registry.types.includes(`type-system:${pick(q, 'type')}`) ? pick(q, 'type') : null) : pick(q, 'type'), family: pick(q, 'family'),
    mode: mode === 'dark' || mode === 'light' ? mode : null,
    ...(q.has('renderRevision') ? {renderRevision: q.get('renderRevision')!} : {}),
    surface: pick(q, 'surface'), motion: pick(q, 'motion'), background: pick(q, 'background'), media: pick(q, 'media'),
    spat: /^(empty|loading|error|success)\.[a-z0-9-]{1,40}$/.test(q.get('spat') ?? '') ? q.get('spat') : null,
    shell: pick(q, 'shell'), width: pick(q, 'width'), density: pick(q, 'density'), device: q.get('device') === '390' ? 390 : 1280,
    layout: pick(q, 'layout'),
    state: /^(empty|loading|error|success)-[a-z0-9-]{1,40}$/.test(q.get('state') ?? '') ? q.get('state') : null,
    content: Object.fromEntries(CONTENT_FIELDS.flatMap(([f]) => { const v = q.get(`c_${f}`); return v && v.length <= 200 ? [[f, v]] : []; })),
    pending: PURPOSES.some(p => p.id === q.get('pending')) ? q.get('pending') : null,
    component: pick(q, 'component'), cvisual: pick(q, 'cvisual'), ctitle: (q.get('ctitle') ?? '').slice(0, 40) || null,
    purposeComponent: purposeFamily ? purposeComponent : null,
    purposeSlot: purposeFamily ? pick(q, 'pcslot') : null,
    chartPreset: q.get('chart') === null ? null : q.get('chart')!.slice(0, 100),
    chartData: q.get('chartData') === null ? null : q.get('chartData')!.slice(0, CHART_DATA_LIMIT + 1),
    chartList: q.get('charts') === null ? null : q.get('charts')!.slice(0, CHART_LIST_LIMIT + 1),
    pvisual: purposeFamily && requestedVisual && registry!.visuals.includes(`family:${requestedVisual}`) ? requestedVisual : null,
    pvariant: purposeFamily ? readAxes(q, 'pcv_', purposeFamily.variants) : {},
    pprops: purposeFamily ? readAxes(q, 'pcp_', purposeFamily.props) : {}, pcontent, pcontentIssues,
    step: step && (STEPS as readonly string[]).includes(step) ? step : 'purpose',
  };
}

export function writeState(state: Partial<AssembleState>): string {
  const q = new URLSearchParams();
  for (const key of ['purpose', 'domainContext', 'style', 'palette', 'set', 'type', 'family', 'mode', 'component', 'cvisual', 'ctitle', 'shell', 'width', 'density', 'layout', 'state', 'pending', 'surface', 'motion', 'background', 'media', 'spat'] as const) if (state[key]) q.set(key, state[key]!);
  if (state.renderRevision !== undefined) q.set('renderRevision', state.renderRevision);
  if (state.typeScenario && Object.hasOwn(SCENARIOS, state.typeScenario) && SCENARIOS[state.typeScenario].purpose === state.purpose) q.set('typeScenario', state.typeScenario);
  if (state.purposeComponent) {
    q.set('pcid', state.purposeComponent);
    if (state.purposeSlot) q.set('pcslot', state.purposeSlot);
  }
  if (state.pvisual) q.set('pcvisual', state.pvisual);
  if (state.device === 390) q.set('device', '390');
  if (state.chartPreset !== null && state.chartPreset !== undefined) q.set('chart', state.chartPreset);
  if (state.chartData) q.set('chartData', state.chartData);
  if (state.chartList != null) q.set('charts', state.chartList);
  for (const [f, v] of Object.entries(state.content ?? {})) q.set(`c_${f}`, v);
  for (const [axis, v] of Object.entries(state.pvariant ?? {})) q.set(`pcv_${axis}`, v);
  for (const [axis, v] of Object.entries(state.pprops ?? {})) q.set(`pcp_${axis}`, String(v));
  const contentErrors: string[] = [...(state.pcontentIssues ?? [])];
  for (const [field, v] of Object.entries(state.pcontent ?? {})) {
    let encoded: string;
    try {
      const json = JSON.stringify(v);
      if (json === undefined) throw new TypeError('value is not JSON serializable');
      encoded = json;
    }
    catch { contentErrors.push(`${field}: URL로 직렬화할 수 없는 값입니다.`); continue; }
    if (encoded.length <= PURPOSE_CONTENT_VALUE_LIMIT) q.set(`pc_${field}`, encoded);
    else contentErrors.push(`${field}: URL 값이 ${PURPOSE_CONTENT_VALUE_LIMIT}자를 넘어 전달하지 않았습니다.`);
  }
  if (Object.keys(state.pcontent ?? {}).length) q.set('pcv', '1');
  if (contentErrors.length) q.set('pc_error', contentErrors.join(' '));
  if (state.step && state.step !== 'purpose') q.set('step', state.step);
  const s = q.toString();
  if (s.length > PURPOSE_CONTENT_URL_LIMIT) {
    const bounded = new URLSearchParams();
    for (const [key, value] of q) if (!key.startsWith('pc_') && key !== 'pc_error') bounded.set(key, value);
    bounded.set('pc_error', `목적 재료 콘텐츠가 URL 길이 제한 ${PURPOSE_CONTENT_URL_LIMIT}자를 넘어 전달되지 않았습니다.`);
    return '/studio/assemble?' + bounded.toString();
  }
  return '/studio/assemble' + (s ? `?${s}` : '');
}

/** 요청에 쓰는 재료 id(접두 붙임). */
export const CHART_DATA_LIMIT = 2000;
/** Transport validation only; chart shape, fields and values belong to Core. */
export function chartInput(state: Pick<AssembleState, 'chartPreset' | 'chartData'>): {chart: Record<string, unknown> | null; error: string | null} {
  if (state.chartPreset == null && !state.chartData) return {chart: null, error: null};
  if (!state.chartPreset || !ID.test(state.chartPreset)) return {chart: null, error: '유효한 차트 프리셋을 선택하세요.'};
  if ((state.chartData?.length ?? 0) > CHART_DATA_LIMIT) return {chart: null, error: '차트 데이터는 최대 ' + CHART_DATA_LIMIT + '자까지 전달할 수 있습니다.'};
  let data: unknown;
  try { data = state.chartData?.trim() ? JSON.parse(state.chartData) : {}; }
  catch { return {chart: null, error: '차트 데이터가 올바른 JSON이 아닙니다.'}; }
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.hasOwn(data, 'preset')) return {chart: null, error: '차트 데이터는 preset을 포함하지 않는 JSON 객체여야 합니다.'};
  return {chart: {...data, preset: 'chart-preset:' + state.chartPreset}, error: null};
}

export const MAX_STUDIO_CHARTS = 6;
export const CHART_LIST_LIMIT = 6000;
export type ChartDraft = {preset: string; data: string};
export type ChartState = Pick<AssembleState, 'chartPreset' | 'chartData' | 'chartList'>;

/** The legacy single-chart URL and the new ordered list share one transport contract. */
export function chartListInput(state: ChartState): {entries: ChartDraft[]; charts: Record<string, unknown>[]; error: string | null} {
  const fail = (error: string, entries: ChartDraft[] = []) => ({entries, charts: [], error});
  let entries: ChartDraft[];
  if (state.chartList != null) {
    if (state.chartPreset != null || state.chartData) return fail('단일 차트와 다중 차트 URL을 동시에 사용할 수 없습니다.');
    if (state.chartList.length > CHART_LIST_LIMIT) return fail('차트 목록이 URL 전송 길이 제한을 넘었습니다.');
    let parsed: unknown;
    try { parsed = JSON.parse(state.chartList); } catch { return fail('차트 목록이 올바른 JSON이 아닙니다.'); }
    if (!Array.isArray(parsed) || parsed.length > MAX_STUDIO_CHARTS || parsed.some(entry => !entry || typeof entry !== 'object' || Array.isArray(entry) || typeof entry.preset !== 'string' || typeof entry.data !== 'string' || Object.keys(entry).some(key => !['preset', 'data'].includes(key)))) return fail('차트 목록은 최대 6개의 preset/data 항목이어야 합니다.');
    entries = parsed;
  } else {
    if (state.chartPreset == null && !state.chartData) return {entries: [], charts: [], error: null};
    entries = [{preset: state.chartPreset ?? '', data: state.chartData ?? ''}];
  }
  const charts: Record<string, unknown>[] = [];
  for (const [index, entry] of entries.entries()) {
    const parsed = chartInput({chartPreset: entry.preset, chartData: entry.data});
    if (parsed.error || !parsed.chart) return fail(`차트 ${index + 1}: ${parsed.error ?? '프리셋을 선택하세요.'}`, entries);
    charts.push(parsed.chart);
  }
  return {entries, charts, error: null};
}

export function requestOf(state: AssembleState, candidates = 1): AssembleRequest | null {
  const content = contentRequest(state.purpose, state.content);
  const selectedCharts = chartListInput(state);
  if (!state.purpose || selectedCharts.error) return null;
  if (selectedCharts.charts.length) content.charts = selectedCharts.charts;
  const selectedScenario = state.typeScenario ? SCENARIOS[state.typeScenario] : null;
  const scenario = selectedScenario?.purpose === state.purpose ? selectedScenario : null;
  const scenarioContent = scenario?.content ?? {};
  const purposeComponents = state.purposeComponent ? (state.purposeSlot ? [1] : [1, 2, 3]).map(n => ({
    purpose: `purpose:${state.purposeComponent}`, id: `purpose-${n}`,
    ...(state.purposeSlot ? {slot: state.purposeSlot} : {}),
    ...(state.pvisual ? {family: `family:${state.pvisual}`} : {}),
    ...(Object.keys(state.pvariant).length ? {variant: state.pvariant} : {}),
    ...(Object.keys(state.pprops).length ? {props: state.pprops} : {}),
    content: state.pcontent,
  })) : null;
  return {
    purpose: state.purpose, candidates,
    ...(state.renderRevision !== undefined ? {renderRevision: state.renderRevision} : {}),
    ...(state.domainContext ? {domainContext: state.domainContext} : {}),
    ...(state.style ? {styleContext: `style-context:${state.style}`} : {}),
    ...(state.palette ? {palette: `palette:${state.palette}`} : {}),
    ...(state.set ? {subtokenSet: `subtoken-set:${state.set}`} : {}),
    ...(state.type ? {typeSystem: `type-system:${state.type}`} : {}),
    ...(state.family ? {families: [`family:${state.family}`]} : {}),
    ...(state.mode ? {mode: state.mode} : {}),
    ...(state.layout ? {pattern: patternOfLayout(state.layout)} : scenario && 'pattern' in scenario ? {pattern: scenario.pattern} : {}),
    ...(state.surface ? {surface: `surface:${state.surface}`} : {}), ...(state.motion ? {motion: `motion:${state.motion}`} : {}),
    ...(state.background ? {background: `background:${state.background}`} : {}), ...(state.media ? {media: `media:${state.media}`} : {}),
    ...(state.spat ? {states: {[state.spat.split('.')[0]]: `state-pattern:${state.spat.slice(state.spat.indexOf('.') + 1)}`}} : {}),
    ...(state.state ? {states: {[state.state.split('-')[0]]: `state-pattern:${state.state}`}} : {}),
    ...(state.shell ? {shell: state.shell} : {}), ...(state.width ? {width: state.width} : {}), ...(state.density ? {density: state.density} : {}),
    ...(purposeComponents ? {components: purposeComponents} : state.component ? {components: [1, 2, 3].map(n => ({base: `base-component:${state.component}`, ...(state.cvisual ? {family: `family:${state.cvisual}`} : {}), content: {id: `c${n}`, title: `${state.ctitle ?? '카드'} ${n}`, body: `${state.ctitle ?? '카드'} ${n} 내용`}}))} : {}),
    ...(Object.keys(scenarioContent).length || Object.keys(content).length ? {content: {...scenarioContent, ...content}} : {}),
  };
}

/** Invalid purpose content must stop Studio before any preview or export can assemble a partial request. */
export function purposeContentReady(state: AssembleState): boolean {
  return state.pcontentIssues.length === 0;
}

/** Return to the matching purpose detail editor with valid selections intact so rejected URL fields can be fixed there. */
export function purposeDetailHref(state: AssembleState, purposeFamily?: PurposeFamily): string | null {
  if (!state.purposeComponent) return null;
  const [group, name] = state.purposeComponent.split('.');
  if (!group || !name) return '/components';
  const q = new URLSearchParams();
  if (state.pvisual) q.set('visual', state.pvisual);
  for (const [axis, value] of Object.entries(state.pvariant)) q.set(`v_${axis}`, value);
  for (const [axis, value] of Object.entries(state.pprops)) q.set(`p_${axis}`, String(value));
  for (const [field, value] of Object.entries(state.pcontent)) {
    const type = purposeFamily?.content[field]?.type;
    if (type === 'string') q.set(`c_${field}`, typeof value === 'string' ? value : JSON.stringify(value));
    else if (type?.startsWith('string[]')) q.set(`c_${field}`, JSON.stringify(value));
    else q.set(`c_${field}`, JSON.stringify(value));
  }
  if (state.palette) q.set('palette', state.palette);
  if (state.set) q.set('set', state.set);
  if (state.type) q.set('type', state.type);
  if (state.mode) q.set('mode', state.mode);
  if (state.device === 390) q.set('device', '390');
  if (state.purpose && state.layout && state.purposeSlot) {
    const placement = purposePlacementOf([state.purpose, patternOfLayout(state.layout), state.purposeSlot].join(':'));
    if (placement) q.set('placement', placement.id);
  }
  const query = q.toString();
  return `/components/purpose/${group}/${name}${query ? `?${query}` : ''}`;
}

/** Apply the same single query-field update as SwapSelect's URL navigation before building a probe request. */
export function withQueryChoice(state: AssembleState, key: string, value: string | null | undefined): AssembleState {
  const queryFields = ['domainContext', 'style', 'palette', 'set', 'type', 'family', 'mode', 'component', 'cvisual', 'ctitle', 'shell', 'width', 'density', 'layout', 'state', 'surface', 'motion', 'background', 'media', 'spat'] as const;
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

/** Purpose changes invalidate the typography example's purpose-bound sample and pattern. */
export function changePurpose(state: AssembleState, purpose: string, {keepType = false} = {}): AssembleState {
  if (state.purpose === purpose) return state;
  if (!state.purpose) return {...state, purpose, typeScenario: null};
  return {...state, purpose, domainContext: null, type: keepType ? state.type : null, typeScenario: null};
}
