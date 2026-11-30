import {PURPOSES, shortId} from './labels.mjs';
import {readState, requestOf, writeState} from './assemble-state.ts';
import {HANDOFF_BASELINE, HANDOFF_BASELINE_VERSION} from './purpose-handoff-data.mjs';

/** @typedef {import('./types').PurposeFamily} PurposeFamily */
/** @typedef {{visual: string, variant: Record<string, string>, props: Record<string, string>, content: Record<string, unknown>, palette: string | null, set: string | null, type: string | null, mode: 'light' | 'dark', device: 390 | 1280}} CQ */
/** @typedef {{visuals: string[], palettes: string[], sets: string[], types: string[]}} CQRegistry */
/** @typedef {{assembleComponents: typeof import('./platform.server').assembleComponents, assembleDesign: typeof import('./platform.server').assembleDesign}} HandoffService */

/** @type {const} */
export const VISUALS = [
  'quiet', 'soft', 'bold', 'editorial',
  'outline-precise', 'corporate-formal', 'dense-enterprise', 'elevated-material',
  'tonal-layered', 'glass', 'luxury', 'expressive',
];

const SAFE = /^[a-z0-9][a-z0-9-]{0,40}$/;
const STRING_ARRAY_ITEM_LIMIT = 200;
const STRING_ARRAY_COUNT_LIMIT = 20;
const CONTENT_URL_VALUE_LIMIT = 12000;
/** @param {string | string[] | undefined} value */
const one = value => (Array.isArray(value) ? value[0] : value) ?? null;
/** @param {unknown} value */
const validStringArray = value => Array.isArray(value)
  && value.length <= STRING_ARRAY_COUNT_LIMIT
  && value.every(item => typeof item === 'string' && item.length <= STRING_ARRAY_ITEM_LIMIT);

/** 요구한 값이 허용 목록에 있을 때만 쓴다. 알 수 없는 값은 기본값으로 읽는다. */
/** @param {Record<string, string | string[] | undefined>} search @param {PurposeFamily} family @param {CQRegistry} [registered] @returns {CQ} */
export function readCQ(search = {}, family, registered) {
  const pickOf = (axes = {}, prefix) => Object.fromEntries(Object.entries(axes).map(([axis, values]) => {
    const asked = one(search[`${prefix}_${axis}`]);
    return [axis, asked && values.includes(asked) ? asked : family.defaults?.[axis] ?? values[0]];
  }));
  const content = {};
  for (const [field, spec] of Object.entries(family.content ?? {})) {
    const value = one(search[`c_${field}`]);
    if (spec.type === 'string' && value !== null && value.length <= STRING_ARRAY_ITEM_LIMIT) content[field] = value;
    if (spec.type.startsWith('string[]') && value !== null && value.length <= CONTENT_URL_VALUE_LIMIT) {
      let structured;
      try { structured = JSON.parse(value); } catch { /* legacy pipe-delimited detail URL */ }
      if (validStringArray(structured)) content[field] = structured;
      else if (!Array.isArray(structured) && value.length <= STRING_ARRAY_ITEM_LIMIT) {
        const items = value.split('|').map(item => item.trim()).filter(Boolean);
        if (items.length <= STRING_ARRAY_COUNT_LIMIT && items.every(item => item.length <= STRING_ARRAY_ITEM_LIMIT)) content[field] = value;
      }
    }
    if (spec.type !== 'string' && !spec.type.startsWith('string[]') && value !== null && value.length <= 2000) {
      try { content[field] = JSON.parse(value); }
      catch {
        // Legacy detail URLs wrote enum and other string values without JSON quoting.
        if (typeof family.example?.content?.[field] === 'string') content[field] = value;
      }
    }
  }
  const visual = one(search.visual);
  const palette = one(search.palette), set = one(search.set), type = one(search.type);
  return {
    visual: visual && VISUALS.includes(visual) && (!registered || registered.visuals.includes(`family:${visual}`)) ? visual : 'soft',
    variant: pickOf(family.variants, 'v'), props: pickOf(family.props, 'p'), content,
    palette: palette && SAFE.test(palette) && (!registered || registered.palettes.includes(`palette:${palette}`)) ? palette : null,
    set: set && SAFE.test(set) && (!registered || registered.sets.includes(`subtoken-set:${set}`)) ? set : null,
    type: type && SAFE.test(type) && (!registered || registered.types.includes(`type-system:${type}`)) ? type : null,
    mode: one(search.mode) === 'dark' ? 'dark' : 'light', device: one(search.device) === '390' ? 390 : 1280,
  };
}

/** @param {PurposeFamily} family */
export const contextOf = family => (family.contexts?.[0] === 'any' ? 'general' : family.contexts?.[0] ?? 'general');

/** @param {PurposeFamily} family @param {CQ} cq @returns {Record<string, unknown>} */
export function contentOf(family, cq) {
  const out = {...family.example?.content};
  for (const [field, value] of Object.entries(cq.content ?? {})) {
    out[field] = family.content?.[field]?.type.startsWith('string[]') && typeof value === 'string'
      ? value.split('|').map(item => item.trim()).filter(Boolean)
      : value;
  }
  return out;
}

/** @param {PurposeFamily} family @param {CQ} cq @param {string} [visual] */
export function requestFor(family, cq, visual = cq.visual) {
  return {
    context: contextOf(family), mode: cq.mode,
    ...(cq.palette ? {palette: `palette:${cq.palette}`} : {}),
    ...(cq.set ? {subtokenSet: `subtoken-set:${cq.set}`} : {}),
    ...(cq.type ? {typeSystem: `type-system:${cq.type}`} : {}),
    items: [{purpose: family.id, visual: `family:${visual}`, variant: cq.variant, props: cq.props, content: contentOf(family, cq)}],
  };
}

/** @param {string} base @param {PurposeFamily} family @param {CQ} cq @param {Partial<CQ>} [patch] */
export function cqHref(base, family, cq, patch = {}) {
  const next = {...cq, ...patch};
  const query = new URLSearchParams();
  if (next.visual !== 'soft') query.set('visual', next.visual);
  for (const axis of Object.keys(family.variants)) if (next.variant[axis] !== family.defaults[axis]) query.set(`v_${axis}`, next.variant[axis]);
  for (const axis of Object.keys(family.props)) if (next.props[axis] !== family.defaults[axis]) query.set(`p_${axis}`, next.props[axis]);
  for (const [field, value] of Object.entries(next.content)) {
    const type = family.content[field]?.type;
    const arrayValue = type?.startsWith('string[]') && typeof value === 'string'
      ? value.split('|').map(item => item.trim()).filter(Boolean)
      : value;
    const encoded = type === 'string' ? String(value) : JSON.stringify(arrayValue);
    if (encoded !== undefined) query.set(`c_${field}`, encoded);
  }
  if (next.palette) query.set('palette', next.palette);
  if (next.set) query.set('set', next.set);
  if (next.type) query.set('type', next.type);
  if (next.mode !== 'light') query.set('mode', next.mode);
  if (next.device !== 1280) query.set('device', String(next.device));
  const serialized = query.toString();
  return serialized ? `${base}?${serialized}` : base;
}

/** @param {PurposeFamily} family @param {CQ} [cq] */
export function isDefaultCQ(family, cq) {
  if (!cq) return true;
  if (cq.visual && cq.visual !== 'soft') return false;
  if (cq.palette !== null && cq.palette !== undefined) return false;
  if (cq.set !== null && cq.set !== undefined) return false;
  if (cq.type !== null && cq.type !== undefined) return false;
  if (cq.mode && cq.mode !== 'light') return false;
  for (const [axis, values] of Object.entries(family.variants ?? {})) {
    const expected = family.defaults?.[axis] ?? family.example?.variant?.[axis] ?? values[0];
    if (cq.variant?.[axis] !== expected) return false;
  }
  for (const [axis, values] of Object.entries(family.props ?? {})) {
    const expected = family.defaults?.[axis] ?? family.example?.props?.[axis] ?? values[0];
    if (cq.props?.[axis] !== expected) return false;
  }
  if (cq.content && Object.keys(cq.content).length > 0) {
    const example = family.example?.content ?? {};
    for (const [k, v] of Object.entries(cq.content)) {
      if (v === undefined) continue;
      const exVal = example[k];
      if (typeof v === 'object' && v !== null) {
        if (JSON.stringify(v) !== JSON.stringify(exVal)) return false;
      } else if (v !== exVal) {
        return false;
      }
    }
  }
  return true;
}

/**
 * 목적 패밀리 상세의 Studio 전달 판정. 상세 페이지와 Manifest 생성기가 이 함수를 공유한다.
 * @param {{family: PurposeFamily, cq?: CQ, service: HandoffService, registry: CQRegistry, bypassCache?: boolean}} input
 */
export function evaluatePurposeStudioHandoff({family, cq, service, registry, bypassCache = false}) {
  const currentCq = cq ?? readCQ({}, family, registry);

  if (!bypassCache && isDefaultCQ(family, currentCq)) {
    const cached = HANDOFF_BASELINE?.[family.id];
    const expectedVersion = family.supportedVersions?.materialVersion ?? family.version ?? '1.0.0';
    if (cached && cached.version === expectedVersion) {
      const short = shortId(family.id);
      return {
        allowed: cached.allowed,
        detailAccepted: cached.detailAccepted,
        detailCore: {ok: cached.detailAccepted, errors: [], value: {}},
        handoff: cached.allowed ? {
          pagePurpose: cached.pagePurpose,
          href: cached.href,
          request: cached.request,
          normalized: cached.normalized ?? {pcontentIssues: []},
          result: {
            ok: true,
            value: {
              candidates: [{
                id: 'c1',
                rank: 1,
                score: 1,
                adjustedScore: 1,
                value: {
                  html: `<div data-purpose="${short}"></div>`,
                  css: '',
                  tokens: {},
                  manifest: {},
                  blueprint: {},
                  standalone: `<div data-purpose="${short}"></div>`,
                  sizes: {desktop: 0, mobile: 0},
                },
              }],
            },
          },
        } : null,
        handoffFailure: cached.allowed ? null : {ok: false, errors: [{code: 'P_HANDOFF_DENIED', message: cached.handoffReason}]},
        handoffReason: cached.handoffReason,
        handoffAttempts: [],
      };
    }
  }

  const pageRequest = requestFor(family, currentCq);
  const detailCore = service.assembleComponents(pageRequest);
  if (!detailCore.ok) {
    return {
      allowed: false, detailAccepted: false, detailCore, handoff: null,
      handoffFailure: detailCore,
      handoffReason: [...new Set(detailCore.errors.map(error => `${error.code}: ${error.message}`))].join(' '),
      handoffAttempts: [],
    };
  }

  const matchingPurposes = PURPOSES.filter(purpose => family.contexts?.includes('any') || family.contexts?.includes(purpose.context));
  const pagePurposes = matchingPurposes.length ? matchingPurposes : PURPOSES;
  const handoffAttempts = [];
  for (const pagePurpose of pagePurposes) {
    const state = {
      purpose: pagePurpose.id, step: 'compare', palette: currentCq.palette, set: currentCq.set,
      type: currentCq.type, mode: currentCq.mode, purposeComponent: shortId(family.id),
      pvisual: currentCq.visual, pvariant: currentCq.variant, pprops: currentCq.props,
      pcontent: contentOf(family, currentCq),
    };
    const href = writeState(state);
    const query = new URL(href, 'http://localhost').searchParams;
    const normalized = readState(query, registry);
    const request = requestOf(normalized, 1);
    const result = request ? service.assembleDesign(request) : null;
    const attempt = {pagePurpose, href, request, normalized, result};
    handoffAttempts.push(attempt);
    if (result?.ok && normalized.pcontentIssues.length === 0) {
      break;
    }
  }

  const handoff = handoffAttempts.find(attempt => attempt.result?.ok && attempt.normalized.pcontentIssues.length === 0);
  const handoffFailure = handoff ? null : handoffAttempts.find(attempt => !attempt.result?.ok)?.result;
  const handoffReason = handoff ? null : (handoffAttempts.find(attempt => attempt.normalized.pcontentIssues.length)?.normalized.pcontentIssues.join(' ')
    ?? (handoffFailure && !handoffFailure.ok ? [...new Set(handoffFailure.errors.map(error => `${error.code}: ${error.message}`))].join(' ') : null));
  return {allowed: Boolean(handoff), detailAccepted: true, detailCore, handoff: handoff ?? null, handoffFailure: handoffFailure ?? null, handoffReason, handoffAttempts};
}
