/** 목적 패밀리 조립·사용자 시드 제안의 Core 경계. 렌더·검사는 등록된 플랫폼 엔진을 재사용한다. */
import {assembleFamilies} from '../platform/families/index.mjs';
import {createPlatform} from '../platform/examples/minimal.mjs';
import {platformEnv} from '../platform/compile.mjs';
import {COLOR_ROLES, COLOR_ROLE_NAMES, PALETTE_SLOTS} from '../platform/contract.mjs';
import {assignSeeds, bindColor, colorOklch, paletteRamps, proposeSubtokenSets as propose, subtokenMatchResult} from '../platform/color.mjs';
import {SUBTOKEN_SETS} from '../platform/data/subtoken-sets.mjs';
import {formRuntime, controlRuntime, escapeHTML} from '../render.mjs';
import {ok, fail, guard, isPlain, jsonClone, checkKeys, badRequest} from './envelope.mjs';
import {diagnostic, hintFor} from './errors.mjs';
import {ACTION_COMPONENT_BY_ID, ACTION_COMPONENT_CSS, ACTION_COMPONENT_RUNTIME, COMMERCE_COMPONENT_BY_ID, COMMERCE_COMPONENT_CSS, COMMERCE_COMPONENT_RUNTIME, LAYOUT_COMPONENT_BY_ID, LAYOUT_CSS} from '../platform/families/contracts.mjs';
import {actionRuntimeFor} from '../platform/families/action.mjs';
import {layoutRuntimeFor} from '../platform/families/layout.mjs';
import {dataDisplayRuntimeFor, tableSelectionParts} from '../platform/families/data-display.mjs';
import {cardSelectionRuntimeFor} from '../platform/families/card-extra.mjs';
import {workPatternRuntimeFor} from '../platform/families/work-patterns.mjs';
import {inventoryRuntimeFor} from '../platform/families/inventory-adjustment.mjs';
import {interactionExtensionParts} from '../materials/interaction-extensions.mjs';
import {cascadeSelectParts} from '../materials/cascade-select.mjs';
import {angleSliderParts} from '../materials/angle-slider.mjs';
import {mobileDialogRuntimeFor} from '../platform/families/mobile.mjs';

const PROPOSE_KEYS = ['seeds', 'palette', 'context', 'mode'];
const REQUEST_KEYS = ['context', 'mode', 'density', 'styleContext', 'palette', 'subtokenSet', 'typeSystem', 'seeds', 'items', 'actions', 'layouts', 'commerce'];
const ITEM_KEYS = ['purpose', 'visual', 'variant', 'props', 'content', 'id'];
const ACTION_KEYS = ['component', 'props'];
const LAYOUT_KEYS = ['component', 'props'];
const COMMERCE_KEYS = ['component', 'props'];
const diag = d => diagnostic(d.code, d.path ?? '$', d.message, hintFor(d.code), {severity: d.severity === 'error' ? undefined : d.severity});

const hueDistance = (a, b) => {
  const delta = Math.abs(a - b);
  return Math.min(delta, 360 - delta);
};

function harmonyFor(colors) {
  const brand = colors.brand.oklch;
  const accent = colors.accent.oklch;
  const chromatic = [brand, accent].filter(value => value.C >= 0.035 && value.h !== null);
  const neutralish = brand.C < 0.035 && accent.C < 0.035;
  // 3.5% OKLCH C separates near-neutral inputs; 15°/45° define mono/analogous,
  // while the 105°–150° and 150°–210° bands cover split/complementary pairings.
  if (neutralish || chromatic.length < 2) return {type: 'neutral', hueDistance: null};
  const distance = hueDistance(brand.h, accent.h);
  const neutral = colors.neutral.oklch;
  if (neutral.C >= 0.06 && neutral.h !== null) {
    const hues = [brand.h, accent.h, neutral.h].sort((a, b) => a - b);
    const gaps = [hues[1] - hues[0], hues[2] - hues[1], 360 - hues[2] + hues[0]];
    if (gaps.every(gap => Math.abs(gap - 120) <= 24)) return {type: 'triadic', hueDistance: distance};
  }
  if (distance <= 15) return {type: 'monochromatic', hueDistance: distance};
  if (distance <= 45) return {type: 'analogous', hueDistance: distance};
  if (distance >= 150 && distance <= 210) return {type: 'complementary', hueDistance: distance};
  if (distance >= 105 && distance <= 150) return {type: 'split-complementary', hueDistance: distance};
  return {type: 'mixed', hueDistance: distance};
}

function saturationFor(colors) {
  const chromas = [colors.brand.oklch.C, colors.accent.oklch.C];
  const chroma = Number((chromas.reduce((sum, value) => sum + value, 0) / chromas.length).toFixed(4));
  // Stable OKLCH C bands keep the display explainable and independent of external data.
  const classification = chroma < 0.035 ? 'neutral' : chroma < 0.08 ? 'soft' : chroma < 0.16 ? 'balanced' : 'vivid';
  return {class: classification, chroma};
}

const ROLE_MAPPING = Object.freeze(Object.fromEntries(PALETTE_SLOTS.map(slot => [
  slot,
  Object.freeze([...new Set(SUBTOKEN_SETS.flatMap(set => Object.entries(set.roles)
    .filter(([, rule]) => rule.from === slot)
    .map(([role]) => role)))].filter(role => COLOR_ROLE_NAMES.includes(role))),
])));

/** Read-only presentation metadata for one selected registered palette. It never changes the registry record. */
export function getPaletteMetadata(args) {
  return guard(() => {
    if (!isPlain(args)) return fail([badRequest('$args', '요청은 {id} 객체여야 합니다.')]);
    const unknown = checkKeys(args, ['id'], '$args');
    if (unknown) return fail([unknown]);
    if (typeof args.id !== 'string' || !args.id) return fail([badRequest('$args.id', '등록 팔레트 ID 문자열이 필요합니다.')]);
    const palette = platformEnv().registry.get(args.id);
    if (palette?.kind !== 'palette') return fail([diagnostic('UNKNOWN_MATERIAL', '$args.id', `등록되지 않은 팔레트: ${args.id}`)]);
    const colors = Object.fromEntries(PALETTE_SLOTS.map(slot => [slot, {hex: palette.seeds[slot], oklch: colorOklch(palette.seeds[slot])}]));
    const preferredSets = (palette.relations ?? []).filter(relation => relation.type === 'prefers').map(relation => ({
      id: relation.to,
      priority: relation.priority,
      reason: relation.reason,
    }));
    const group = palette.tags?.find(tag => tag.startsWith('group:'))?.slice('group:'.length)
      ?? palette.tags?.find(tag => tag.startsWith('family:'))?.slice('family:'.length)
      ?? 'unclassified';
    const family = palette.tags?.find(tag => tag.startsWith('family:'))?.slice('family:'.length) ?? group;
    const candidate = slot => ({slot, hex: palette.seeds[slot], roles: ROLE_MAPPING[slot]});
    return ok({
      palette: {
        id: palette.id, label: palette.label, seeds: {...palette.seeds}, group, family,
        tone: palette.tone, contexts: [...palette.contexts], preferredSets,
        source: {...palette.source},
      },
      candidates: {
        brand: candidate('brand'), secondary: candidate('accent'), accent: candidate('accent'), neutral: candidate('neutral'),
      },
      colors,
      harmony: harmonyFor(colors),
      saturation: saturationFor(colors),
      roleMapping: ROLE_MAPPING,
    });
  });
}

/** 등록 팔레트 또는 요청 시드의 서브토큰 호환성 조회. 입력 시드는 요청 동안만 쓴다. */
export function proposeSubtokenSets(args) {
  return guard(() => {
    if (!isPlain(args)) return fail([badRequest('$args', '요청은 {palette} 또는 {seeds} 객체여야 합니다.')]);
    const unknown = checkKeys(args, PROPOSE_KEYS, '$args');
    if (unknown) return fail([unknown]);
    if (args.palette !== undefined) {
      if (args.seeds !== undefined) return fail([badRequest('$args.seeds', '등록 팔레트와 직접 입력 색을 함께 지정할 수 없습니다.')]);
      if (typeof args.palette !== 'string') return fail([badRequest('$args.palette', '등록 팔레트 ID 문자열이 필요합니다.')]);
      if (args.mode !== undefined && !['light', 'dark'].includes(args.mode)) return fail([badRequest('$args.mode', '모드는 light 또는 dark입니다.')]);
      if (args.context !== undefined && (typeof args.context !== 'string' || !args.context)) return fail([badRequest('$args.context', '맥락 이름이 필요합니다.')]);
      const palette = platformEnv().registry.get(args.palette);
      if (palette?.kind !== 'palette') return fail([diagnostic('UNKNOWN_MATERIAL', '$args.palette', `등록되지 않은 팔레트: ${args.palette}`)]);
      return ok(jsonClone(subtokenMatchResult({id: palette.id, kind: palette.kind, seeds: palette.seeds}, {context: args.context, mode: args.mode})));
    }
    if (args.seeds === undefined) return fail([badRequest('$args.seeds', 'hex 시드 배열이 필요합니다.')]);
    const result = propose(args.seeds, {context: args.context, mode: args.mode});
    if (!result.ok) return fail(result.errors.map(e => diag({...e, path: '$args.seeds'})));
    return ok(jsonClone(result));
  });
}

/** 선택된 팔레트·세트·모드의 색상 계층을 위한 내부 조회. 기본 제안 응답은 경량 형태로 유지한다. */
export function getSubtokenColorDetail(args) {
  return guard(() => {
    if (!isPlain(args)) return fail([badRequest('$args', '요청은 {palette|seeds, set, mode} 객체여야 합니다.')]);
    const unknown = checkKeys(args, ['palette', 'seeds', 'set', 'mode'], '$args');
    if (unknown) return fail([unknown]);
    if (typeof args.set !== 'string' || !args.set) return fail([badRequest('$args.set', '서브토큰 세트 ID가 필요합니다.')]);
    if (args.mode !== undefined && !['light', 'dark'].includes(args.mode)) return fail([badRequest('$args.mode', '모드는 light 또는 dark입니다.')]);

    let palette;
    if (args.palette !== undefined) {
      if (args.seeds !== undefined) return fail([badRequest('$args.seeds', '등록 팔레트와 직접 입력 색을 함께 지정할 수 없습니다.')]);
      if (typeof args.palette !== 'string') return fail([badRequest('$args.palette', '등록 팔레트 ID 문자열이 필요합니다.')]);
      const record = platformEnv().registry.get(args.palette);
      if (record?.kind !== 'palette') return fail([diagnostic('UNKNOWN_MATERIAL', '$args.palette', `등록되지 않은 팔레트: ${args.palette}`)]);
      palette = {id: record.id, kind: record.kind, seeds: record.seeds};
    } else {
      if (!Array.isArray(args.seeds)) return fail([badRequest('$args.seeds', 'hex 시드 배열이 필요합니다.')]);
      const assigned = assignSeeds(args.seeds);
      if (!assigned.ok) return fail(assigned.errors.map(e => diag({...e, path: '$args.seeds'})));
      palette = {id: 'palette:user-seeds', kind: 'palette', seeds: assigned.seeds};
    }

    const set = SUBTOKEN_SETS.find(item => item.id === args.set);
    if (!set) return fail([diagnostic('P_ATTR_UNKNOWN', '$args.set', `등록되지 않은 서브토큰 세트: ${args.set}`)]);
    const compatibility = new Map();
    const reasons = [];
    for (const compatibleMode of set.modes) {
      const result = bindColor(palette, set, compatibleMode);
      compatibility.set(compatibleMode, result);
      if (!result.ok) reasons.push({mode: compatibleMode, message: result.error?.message ?? `${compatibleMode} 대비 미달`});
    }
    if (reasons.length) return fail([diagnostic('P_CHECK_CONTRAST', '$args.set', reasons.map(reason => `${reason.mode}: ${reason.message}`).join('; '))]);

    const mode = args.mode ?? 'light';
    const binding = compatibility.get(mode) ?? bindColor(palette, set, mode);
    if (!binding.ok) return fail([diag({...binding.error, path: '$args.mode'})]);
    const ramps = paletteRamps(palette);
    const adjustments = Object.entries(set.roles).flatMap(([role, rule]) => {
      if (rule.from === undefined) return [];
      const initial = ramps[rule.from]?.[rule[mode]];
      const adjusted = binding.roles[role];
      return adjusted !== initial ? [{role, mode, from: rule.from, originalStep: rule[mode], initial, adjusted}] : [];
    });
    return ok({palette: palette.id, set: set.id, mode, ramps, roleVariables: COLOR_ROLES, ...binding, adjustments});
  });
}

const paletteForSeeds = (seeds, setId) => {
  const proposal = propose(seeds);
  if (!proposal.ok) return {error: proposal.errors.map(e => diag({...e, path: '$.seeds'}))};
  const selected = setId ? proposal.candidates.find(x => x.set === setId) : proposal.candidates[0];
  if (!selected) {
    const rejected = proposal.rejected.find(x => x.set === setId);
    const noUsableSet = !setId && proposal.candidates.length === 0;
    const detail = rejected?.reasons.map(x => `${x.mode}: ${x.message}`).join('; ')
      ?? (noUsableSet ? proposal.rejected.map(x => `${x.set}: ${x.reasons.map(y => `${y.mode}: ${y.message}`).join('; ')}`).join(' | ') : '제안된 서브토큰 세트가 아닙니다.');
    const code = rejected || noUsableSet ? 'P_CHECK_CONTRAST' : 'P_ATTR_UNKNOWN';
    return {error: [diagnostic(code, '$.subtokenSet', `${setId ?? '(기본 세트)'}: ${detail}`, hintFor(code))]};
  }
  const source = platformEnv().registry.get('palette:static-kit');
  return {record: {...source, id: 'palette:user-seeds', label: '요청 시드 팔레트', seeds: proposal.palette.seeds, relations: [], quality: {status: 'implemented', evidence: []}, source: {origin: '요청에 전달된 사용자 색상', license: 'internal'}, reuses: []}, proposal, selectedSet: selected.set};
};

function standalone({mode, css, html, script, manifest}) {
  const title = escapeHTML(manifest.purposeItems.map(x => x.purpose).join(', ') || '목적 패밀리 미리보기');
  return `<!doctype html>\n<html lang="ko" data-theme="${mode}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; connect-src 'none'"><meta name="color-scheme" content="${mode}"><meta name="generator" content="Static Kit platform ${manifest.platformContract}"><title>${title}</title><style>\n${css}</style></head><body>${html}<script>${script}</script></body></html>\n`;
}

/**
 * assembleComponents(request) → envelope {css, html, script, standalone, manifest}.
 * request.items는 목적 패밀리 시연을 위해 선택한 시각 언어·변형·props·콘텐츠다.
 * seeds를 주면 그 요청에 한해 palette:user-seeds를 만들고, 제안 통과한 세트만 조립한다.
 */
export function assembleComponents(request) { return assembleComponentsInEnvironment(request); }

// Internal entry for a curated, isolated study environment; public requests cannot select an environment.
export function assembleComponentsInEnvironment(request, environment) {
  return guard(() => {
    if (!isPlain(request)) return fail([badRequest('$args', '요청은 {context, items} 객체여야 합니다.')]);
    const unknown = checkKeys(request, REQUEST_KEYS, '$args');
    if (unknown) return fail([unknown]);
    if (typeof request.context !== 'string' || !request.context) return fail([badRequest('$args.context', '맥락(context) 문자열이 필요합니다.')]);
    if (!Array.isArray(request.items) || request.items.length < 1 || request.items.length > 8) return fail([badRequest('$args.items', 'items는 목적 패밀리 1~8개의 배열이어야 합니다.')]);
    const purposeIds = new Set();
    for (const [i, item] of request.items.entries()) {
      if (!isPlain(item)) return fail([badRequest(`$args.items[${i}]`, '항목은 목적 패밀리 객체여야 합니다.')]);
      const bad = checkKeys(item, ITEM_KEYS, `$args.items[${i}]`);
      if (bad) return fail([bad]);
      if (typeof item.purpose !== 'string' || typeof item.visual !== 'string') return fail([badRequest(`$args.items[${i}]`, 'purpose와 visual id가 필요합니다.')]);
      for (const key of ['variant', 'props', 'content']) if (item[key] !== undefined && !isPlain(item[key])) return fail([badRequest(`$args.items[${i}].${key}`, `${key}는 객체여야 합니다.`)]);
      const uid = item.id ?? item.purpose.slice('purpose:'.length).replace('.', '-');
      if (typeof uid === 'string' && purposeIds.has(uid)) return fail([badRequest(`$args.items[${i}].id`, `id가 겹칩니다: ${uid}. 목적 패밀리마다 다른 id를 주세요.`)]);
      if (typeof uid === 'string') purposeIds.add(uid);
    }
    if (request.actions !== undefined) {
      if (!Array.isArray(request.actions) || request.actions.length > 12) return fail([badRequest('$args.actions', 'actions는 액션 컴포넌트 0~12개 배열이어야 합니다.')]);
      for (const [i, item] of request.actions.entries()) {
        if (!isPlain(item)) return fail([badRequest(`$args.actions[${i}]`, '항목은 {component, props} 객체여야 합니다.')]);
        const bad = checkKeys(item, ACTION_KEYS, `$args.actions[${i}]`);
        if (bad) return fail([bad]);
        if (typeof item.component !== 'string' || !ACTION_COMPONENT_BY_ID.has(item.component)) return fail([badRequest(`$args.actions[${i}].component`, '등록된 component id가 필요합니다.')]);
        if (item.props !== undefined && !isPlain(item.props)) return fail([badRequest(`$args.actions[${i}].props`, 'props는 객체여야 합니다.')]);
        const uid = item.props?.id;
        if (uid !== undefined && request.actions.findIndex(x => x.props?.id === uid) !== i) return fail([badRequest(`$args.actions[${i}].props.id`, `id가 겹칩니다: ${String(uid)}. 마크업 id와 메뉴 참조가 한 곳을 가리키도록 액션마다 다른 id를 주세요.`)]);
      }
    }
    if (request.layouts !== undefined) {
      if (!Array.isArray(request.layouts) || request.layouts.length > 12) return fail([badRequest('$args.layouts', 'layouts는 레이아웃 컴포넌트 0~12개 배열이어야 합니다.')]);
      for (const [i, item] of request.layouts.entries()) {
        if (!isPlain(item)) return fail([badRequest(`$args.layouts[${i}]`, '항목은 {component, props} 객체여야 합니다.')]);
        const bad = checkKeys(item, LAYOUT_KEYS, `$args.layouts[${i}]`);
        if (bad) return fail([bad]);
        if (typeof item.component !== 'string' || !LAYOUT_COMPONENT_BY_ID.has(item.component)) return fail([badRequest(`$args.layouts[${i}].component`, '등록된 component id가 필요합니다.')]);
        if (item.props !== undefined && !isPlain(item.props)) return fail([badRequest(`$args.layouts[${i}].props`, 'props는 객체여야 합니다.')]);
        const uid = item.props?.id;
        if (uid !== undefined && request.layouts.findIndex(x => x.props?.id === uid) !== i) return fail([badRequest(`$args.layouts[${i}].props.id`, `id가 겹칩니다: ${String(uid)}. 레이아웃마다 다른 id를 주세요.`)]);
      }
    }
    if (request.commerce !== undefined) {
      if (!Array.isArray(request.commerce) || request.commerce.length > 11) return fail([badRequest('$args.commerce', 'commerce는 커머스 컴포넌트 0~11개 배열이어야 합니다.')]);
      for (const [i, item] of request.commerce.entries()) {
        if (!isPlain(item)) return fail([badRequest(`$args.commerce[${i}]`, '항목은 {component, props} 객체여야 합니다.')]);
        const bad = checkKeys(item, COMMERCE_KEYS, `$args.commerce[${i}]`);
        if (bad) return fail([bad]);
        if (typeof item.component !== 'string' || !COMMERCE_COMPONENT_BY_ID.has(item.component)) return fail([badRequest(`$args.commerce[${i}].component`, '등록된 component id가 필요합니다.')]);
        if (item.props !== undefined && !isPlain(item.props)) return fail([badRequest(`$args.commerce[${i}].props`, 'props는 객체여야 합니다.')]);
        const uid = item.props?.id;
        if (uid !== undefined && request.commerce.findIndex(x => x.props?.id === uid) !== i) return fail([badRequest(`$args.commerce[${i}].props.id`, `id가 겹칩니다: ${String(uid)}. 항목마다 다른 id를 주세요.`)]);
      }
    }
    let env = environment ?? platformEnv(), palette = request.palette, subtokenSet = request.subtokenSet, userPalette = null;
    if (request.seeds !== undefined) {
      if (environment) return fail([badRequest('$args.seeds', 'Study uses a fixed registered palette')]);
      const p = paletteForSeeds(request.seeds, request.subtokenSet);
      if (p.error) return fail(p.error);
      env = createPlatform({records: [p.record]}); palette = p.record.id; subtokenSet = p.selectedSet; userPalette = {id: palette, seeds: p.proposal.palette.seeds};
    }
    const {seeds: _transient, actions: _actions, layouts: _layouts, commerce: _commerce, ...assemblyRequest} = request;
    const engine = assembleFamilies(env, {...assemblyRequest, palette, subtokenSet, items: request.items});
    if (!engine.ok) return fail(engine.diagnostics.map(diag));
    const bases = engine.value.manifest.families.bases;
    const actionItems = (request.actions ?? []).map((item, i) => ({component: item.component, props: {id: `action-${i}`, ...(item.props ?? {})}}));
    let actionHtml = '';
    try { actionHtml = actionItems.map(item => ACTION_COMPONENT_BY_ID.get(item.component).render(item.props)).join(''); }
    catch (e) { return fail([badRequest('$args.actions', `액션 컴포넌트를 렌더하지 못했습니다: ${e.message}`)]); }

    const layoutItems = (request.layouts ?? []).map((item, i) => ({component: item.component, props: {id: `layout-${i}`, ...(item.props ?? {})}}));
    let layoutHtml = '';
    try { layoutHtml = layoutItems.map(item => LAYOUT_COMPONENT_BY_ID.get(item.component).render(item.props)).join(''); }
    catch (e) { return fail([badRequest('$args.layouts', `레이아웃 컴포넌트를 렌더하지 못했습니다: ${e.message}`)]); }

    const commerceItems = (request.commerce ?? []).map((item, i) => ({component: item.component, props: {id: `commerce-${i}`, ...(item.props ?? {})}}));
    let commerceHtml = '';
    try { commerceHtml = commerceItems.map(item => COMMERCE_COMPONENT_BY_ID.get(item.component).render(item.props)).join(''); }
    catch (e) { return fail([badRequest('$args.commerce', `커머스 컴포넌트를 렌더하지 못했습니다: ${e.message}`)]); }
    // actions는 button-control을 렌더하므로 items가 쓰지 않아도 기반 버튼 런타임(토글·로딩 차단)이 필요하다.
    const runtimeBases = actionItems.length ? [...new Set([...bases, 'base-component:button-control'])].sort() : bases;
    const script = formRuntime + controlRuntime({catalogVersion: '2.7.0', tree: {type: 'page', children: runtimeBases.map(id => ({type: id.slice('base-component:'.length)}))}})
      + (actionItems.length ? ACTION_COMPONENT_RUNTIME : actionRuntimeFor(request.items.map(item => item.purpose)))
      + layoutRuntimeFor(layoutItems.map(item => item.component))
      + (commerceItems.length ? COMMERCE_COMPONENT_RUNTIME : '')
      + dataDisplayRuntimeFor(request.items.map(item => item.purpose))
      + cardSelectionRuntimeFor(request.items.map(item => item.purpose))
      + workPatternRuntimeFor(request.items.map(item => item.purpose))
      + inventoryRuntimeFor(request.items.map(item => item.purpose));
    const mobileRuntime = mobileDialogRuntimeFor(request.items.map(item => item.purpose));
    const angle = angleSliderParts(engine.value.html),cascade = cascadeSelectParts(engine.value.html),interaction = interactionExtensionParts(engine.value.html),tableSelection = tableSelectionParts(engine.value.html);
    const withMobileRuntime = script + mobileRuntime + angle.script + cascade.script + interaction.script + tableSelection.script;
    const purposeItems = request.items.map(item => {
      const family = env.registry.get(item.purpose);
      const defaults = fields => Object.fromEntries(Object.keys(fields).map(key => [key, family.defaults[key]]));
      return {purpose: item.purpose, visual: item.visual, variant: {...defaults(family.variants), ...(item.variant ?? {})}, props: {...defaults(family.props), ...(item.props ?? {})}, content: item.content ?? {}, id: item.id ?? null};
    });
    const manifest = {
      ...engine.value.manifest,
      platformContract: engine.value.manifest.platformContract,
      selection: {...engine.value.manifest.selection, ...(palette ? {palette} : {}), ...(subtokenSet ? {subtokenSet} : {}), context: request.context, mode: request.mode ?? 'light', density: request.density ?? 'comfortable'},
      purposeItems,
    };
    const value = {css: engine.value.css + angle.css + cascade.css + interaction.css + tableSelection.css + (actionItems.length ? ACTION_COMPONENT_CSS : '') + (layoutItems.length ? LAYOUT_CSS : '') + (commerceItems.length ? COMMERCE_COMPONENT_CSS : ''), html: engine.value.html + actionHtml + layoutHtml + commerceHtml, script: withMobileRuntime, manifest: {...manifest, ...(actionItems.length ? {actionItems} : {}), ...(layoutItems.length ? {layoutItems} : {}), ...(commerceItems.length ? {commerceItems} : {})}};
    if (userPalette) value.manifest.userPalette = userPalette;
    value.standalone = standalone({...value, mode: manifest.selection.mode});
    return ok(jsonClone(value), engine.diagnostics.map(diag));
  });
}
