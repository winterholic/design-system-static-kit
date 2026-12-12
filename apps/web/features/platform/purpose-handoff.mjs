import {PURPOSES, shortId} from './labels.mjs';
import {readState, requestOf, writeState} from './assemble-state.ts';
import {purposePlacementOf, SINGLE_AUTO_PLACEMENT, singlePlacementCandidates} from './material-library.mjs';

/** @typedef {import('./types').PurposeFamily} PurposeFamily */
/** @typedef {{visual: string, variant: Record<string, string>, props: Record<string, string | boolean>, content: Record<string, unknown>, palette: string | null, set: string | null, type: string | null, mode: 'light' | 'dark', device: 390 | 1280, placement?: string | null}} CQ */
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
    const selected = asked === null ? undefined : values.find(value => String(value) === asked);
    return [axis, selected ?? family.defaults?.[axis] ?? values[0]];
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
  const placement = one(search.placement);
  const palette = one(search.palette), set = one(search.set), type = one(search.type);
  return {
    visual: visual && VISUALS.includes(visual) && (!registered || registered.visuals.includes(`family:${visual}`)) ? visual : 'soft',
    variant: pickOf(family.variants, 'v'), props: pickOf(family.props, 'p'), content,
    palette: palette && SAFE.test(palette) && (!registered || registered.palettes.includes(`palette:${palette}`)) ? palette : null,
    set: set && SAFE.test(set) && (!registered || registered.sets.includes(`subtoken-set:${set}`)) ? set : null,
    type: type && SAFE.test(type) && (!registered || registered.types.includes(`type-system:${type}`)) ? type : null,
    mode: one(search.mode) === 'dark' ? 'dark' : 'light', device: one(search.device) === '390' ? 390 : 1280,
    ...(placement ? {placement: placement.length <= 100 ? placement : 'invalid'} : {}),
  };
}

/** Registered specimen recovery is explicit: reset only variant/props/content,
 * keep selected materials, mode, device and requested placement. */
export function registeredExampleCQ(family, cq) {
  const defaults = readCQ({}, family);
  return {...cq, variant: {...defaults.variant, ...family.example?.variant},
    props: {...defaults.props, ...family.example?.props}, content: {}};
}

// A separate, user-selected example for the actual landing template. Do not
// rewrite isolated specimen links in ordinary single-placement discovery.
export function topbarLandingExampleCQ(cq) {
  return {...cq, placement: 'saas-landing:marketing-landing:shell-header', content: {...cq.content,
    brandHref: '#main',
    items: [{label:'소개',href:'#main',icon:'home',current:true},{label:'기능',href:'#features',icon:'grid'},{label:'요금',href:'#pricing',icon:'tag'},{label:'질문',href:'#faq',icon:'help-circle'}]}};
}

/** Explicit template-specific replacement; the ordinary placement search never
 * rewrites the user's menu destinations. */
export function drawerLandingExampleCQ(cq) {
  const items = topbarLandingExampleCQ(cq).content.items;
  return {...cq, placement: 'saas-landing:marketing-landing:shell-drawer', content: {...cq.content, items}};
}

/** Explicit dashboard example. The default dashboard has no named section anchors. */
export function sidebarDashboardExampleCQ(cq) {
  return {...cq, placement: 'work-dashboard:dashboard-grid:shell-aside', content: {...cq.content,
    brandHref: '#main',
    items: [{label:'대시보드',href:'#main',icon:'home',current:true},{label:'도움말',href:'https://github.com/winterholic/design-system-static-kit',icon:'help-circle'}],
    footerItems: [{label:'설명서',href:'https://github.com/winterholic/design-system-static-kit#readme',icon:'file'},{label:'본문',href:'#main',icon:'grid'}]}};
}

/** Explicit settings-shell example; no brand field is supported by this family. */
export function collapsibleSidebarSettingsExampleCQ(cq) {
  return {...cq, placement: 'work-dashboard:admin-settings:shell-aside', content: {...cq.content,
    items: [{label:'설정',href:'#main',current:true},{label:'도움말',href:'https://github.com/winterholic/design-system-static-kit'}]}};
}

/** Explicit mobile shell example; selected static/sticky variant is preserved. */
export function bottomMobileExampleCQ(cq) {
  return {...cq, placement: 'work-dashboard:mobile-navigation:shell-bottom', content: {...cq.content,
    items: [{label:'일정',href:'#main',icon:'calendar',current:true},{label:'프로젝트',href:'https://github.com/winterholic/design-system-static-kit',icon:'folder'},{label:'도움말',href:'https://github.com/winterholic/design-system-static-kit#readme',icon:'help-circle'}]}};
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
  for (const axis of Object.keys(family.props)) if (next.props[axis] !== family.defaults[axis]) query.set(`p_${axis}`, String(next.props[axis]));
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
  if (next.placement) query.set('placement', next.placement);
  const serialized = query.toString();
  return serialized ? `${base}?${serialized}` : base;
}

/**
 * 목적 패밀리의 Studio 전달 판정. Core 요청과 결과, 모든 후보의 진단을 보존한다.
 * @param {{family: PurposeFamily, cq?: CQ, service: HandoffService, registry: CQRegistry}} input
 */
export function evaluatePurposeStudioHandoff({family, cq, service, registry}) {
  const currentCq = cq ?? readCQ({}, family, registry);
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
  /** @param {(typeof PURPOSES)[number]} pagePurpose @param {{layout?: string, purposeSlot?: string, device?: 390 | 1280, domainContext?: string}} [placement] */
  const checkHandoff = (pagePurpose, placement = {}) => {
    const state = {
      purpose: pagePurpose.id, step: 'compare', palette: currentCq.palette, set: currentCq.set,
      type: currentCq.type, mode: currentCq.mode, purposeComponent: shortId(family.id),
      pvisual: currentCq.visual, pvariant: currentCq.variant, pprops: currentCq.props,
      pcontent: contentOf(family, currentCq), device: currentCq.device, ...placement,
    };
    const href = writeState(state);
    const query = new URL(href, 'http://localhost').searchParams;
    const normalized = readState(query, registry);
    const request = requestOf(normalized, 1);
    const result = request ? service.assembleDesign(request) : null;
    return {pagePurpose, href, request, normalized, result};
  };
  // Explicit placement requests one instance at precisely the chosen location.
  // Never silently substitute an automatic destination when that request fails.
  const discoverSingle = currentCq.placement === SINGLE_AUTO_PLACEMENT;
  const target = currentCq.placement && !discoverSingle ? purposePlacementOf(currentCq.placement) : null;
  const targetPurpose = target && PURPOSES.find(purpose => purpose.id === target.purpose);
  if (currentCq.placement && !discoverSingle && (!target || !targetPurpose || (target.familyId && target.familyId !== family.id))) {
    return {allowed: false, detailAccepted: true, detailCore, handoff: null,
      handoffFailure: null, handoffReason: '등록되지 않은 페이지 배치 위치입니다. 배치 위치를 다시 선택하세요.', handoffAttempts: []};
  }
  /** @param {ReturnType<typeof checkHandoff>} attempt */
  const accepted = attempt => attempt.result?.ok && attempt.normalized.pcontentIssues.length === 0;
  const handoffAttempts = discoverSingle ? [] : target && targetPurpose
    ? [checkHandoff(targetPurpose, {layout: target.layout, purposeSlot: target.slot, ...(target.shell ? {shell: target.shell} : {}), ...(target.domainContext ? {domainContext: target.domainContext} : {})})]
    : pagePurposes.map(pagePurpose => checkHandoff(pagePurpose));
  let handoff = handoffAttempts.find(accepted);
  if (discoverSingle) {
    // Try only context-matched registered slots, one at a time. Stop as soon as Core
    // approves a complete page; do not change visual, materials, content or props.
    for (const destination of singlePlacementCandidates(family)) {
      const pagePurpose = PURPOSES.find(p => p.id === destination.purpose);
      if (!pagePurpose) continue;
      const attempt = checkHandoff(pagePurpose, {layout: destination.layout, purposeSlot: destination.slot, ...(destination.shell ? {shell: destination.shell} : {}), ...(destination.domainContext ? {domainContext: destination.domainContext} : {})});
      handoffAttempts.push(attempt);
      if (accepted(attempt)) { handoff = attempt; break; }
      if (attempt.normalized.pcontentIssues.length) break;
    }
  }
  // A stock adjustment grid is one operational surface, not three independent specimens.
  if (!currentCq.placement && !handoff && family.id === 'purpose:table.inventory-adjustment') {
    const dashboard = pagePurposes.find(pagePurpose => pagePurpose.id === 'work-dashboard');
    if (dashboard) {
      const attempt = checkHandoff(dashboard, {layout: 'erp-workspace', purposeSlot: 'work', device: currentCq.device});
      handoffAttempts.push(attempt);
      if (accepted(attempt)) handoff = attempt;
    }
  }
  // A dense table variant can occupy the dashboard's single detail slot.
  if (!currentCq.placement && !handoff && family.id === 'purpose:table.dense' && currentCq.visual === 'dense-enterprise') {
    const dashboard = pagePurposes.find(pagePurpose => pagePurpose.id === 'work-dashboard');
    if (dashboard) {
      const attempt = checkHandoff(dashboard, {layout: 'dashboard-grid', purposeSlot: 'detail', device: currentCq.device});
      handoffAttempts.push(attempt);
      if (accepted(attempt)) handoff = attempt;
    }
  }
  const handoffFailure = handoffAttempts.find(attempt => !attempt.result?.ok)?.result;
  const handoffReason = handoffAttempts.find(attempt => attempt.normalized.pcontentIssues.length)?.normalized.pcontentIssues.join(' ')
    ?? (handoffFailure && !handoffFailure.ok ? [...new Set(handoffFailure.errors.map(error => `${error.code}: ${error.message}`))].join(' ') : null);
  const reason = discoverSingle && !handoff
    ? handoffAttempts.length
      ? `단일 배치 위치 ${handoffAttempts.length}곳을 확인했지만 조립 가능한 위치를 찾지 못했습니다. ${handoffReason ?? ''}`.trim()
      : '이 컴포넌트의 페이지 유형에 맞는 단일 배치 후보가 아직 없습니다.'
    : handoffReason;
  return {allowed: Boolean(handoff), detailAccepted: true, detailCore, handoff: handoff ?? null, handoffFailure: handoffFailure ?? null, handoffReason: reason, handoffAttempts};
}
