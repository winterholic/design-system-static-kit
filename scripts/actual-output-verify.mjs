/**
 * actual-output-verify.mjs
 *
 * TASK-TRG-02 / REQUEST §12.3: 실제 출력 검사기
 * 단순히 manifest의 선택 ID나 주석·메타데이터만 변경되고 실제 HTML 또는 CSS 출력이
 * 동일한 회귀(ADR 0012 §8 D1/D2)를 대표 출력에서 탐지한다.
 *
 * 9개 핵심 축:
 * 1. palette (팔레트)
 * 2. subtokenSet (서브토큰 세트)
 * 3. typeSystem (타이포그래피 시스템)
 * 4. componentVariant (컴포넌트 변형)
 * 5. visualFamily (시각 패밀리)
 * 6. layout (레이아웃)
 * 7. density (밀도)
 * 8. surface (표면)
 * 9. motion (모션)
 */

import {assembleDesign, assembleLayoutSpecimen, compileBlueprint} from '../src/service/index.mjs';

export const REQUIRED_AXES = Object.freeze([
  'palette',
  'subtokenSet',
  'typeSystem',
  'componentVariant',
  'visualFamily',
  'layout',
  'density',
  'surface',
  'motion',
]);

/**
 * CSS에서 주석을 제거하여 실질적인 선언 및 규칙만 남긴다.
 */
export function stripCssComments(css) {
  if (typeof css !== 'string') return '';
  return css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
}

/**
 * HTML에서 주석을 제거하여 실질적인 마크업만 남긴다.
 */
export function stripHtmlComments(html) {
  if (typeof html !== 'string') return '';
  return html.replace(/<!--[\s\S]*?-->/g, '').trim();
}

function markupOnly(html) {
  return stripHtmlComments(html)
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
}

function normalizeHtml(html) {
  return markupOnly(html)
    .replace(/\s+data-[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .trim();
}

function normalizeCssFormatting(css) {
  return stripCssComments(css).replace(/\s+/g, ' ').replace(/\s*([{}:;,>+~])\s*/g, '$1').trim();
}

const VOID_TAGS = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));

function parseHtmlElements(html) {
  const elements = [];
  const stack = [];
  const lastChild = new Map();
  const tagPattern = /<(\/?)([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  for (const [, closing, name, raw] of markupOnly(html).matchAll(tagPattern)) {
    const tag = name.toLowerCase();
    if (closing) {
      const open = stack.findLastIndex(element => element.tag === tag);
      if (open >= 0) stack.length = open;
      continue;
    }
    const attrs = Object.create(null);
    for (const match of raw.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
    }
    const parent = stack.at(-1) ?? null;
    const element = {tag, attrs, parent, previous: lastChild.get(parent) ?? null, index: elements.length};
    elements.push(element);
    lastChild.set(parent, element);
    if (!VOID_TAGS.has(tag) && !raw.endsWith('/')) stack.push(element);
  }
  return elements;
}

function splitCssRules(css) {
  const rules = [];
  const walk = (source, start = 0, end = source.length, context = []) => {
    let cursor = start;
    while (cursor < end) {
      const open = source.indexOf('{', cursor);
      if (open < 0 || open >= end) break;
      const header = source.slice(cursor, open).trim();
      let depth = 1, close = open + 1;
      for (; close < end && depth; close++) {
        if (source[close] === '{') depth++;
        else if (source[close] === '}') depth--;
      }
      const bodyEnd = close - 1;
      if (header.startsWith('@')) walk(source, open + 1, bodyEnd, [...context, header]);
      else if (header) {
        const declarations = source.slice(open + 1, bodyEnd).split(';').map(part => {
          const colon = part.indexOf(':');
          if (colon < 1) return '';
          const property = part.slice(0, colon).trim().toLowerCase();
          const value = part.slice(colon + 1).trim().replace(/\s+/g, ' ').replace(/\s*([(),:])\s*/g, '$1');
          return `${property}:${value}`;
        }).filter(Boolean).sort();
        if (declarations.length) rules.push({selectors: header.split(',').map(s => s.trim()), declarations, context});
      }
      cursor = close;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  return rules;
}

const PSEUDO = /(?<!:):[\w-]+(?:\([^)]*\))?/g;

function selectorTargets(selector, elements) {
  if (!selector || selector.includes('::')) return [];
  if (selector === ':root') return elements.length ? [elements[0]] : [];
  const tokens = selector.match(/(?:\[[^\]]*\]|\([^)]*\)|[^\s>+~])+|[>+~]/g) ?? [];
  const parts = [];
  const combinators = [];
  let combinator = ' ';
  for (const token of tokens) {
    if (['>', '+', '~'].includes(token)) combinator = token;
    else {
      if (parts.length) combinators.push(combinator);
      parts.push(token.replace(PSEUDO, ''));
      combinator = ' ';
    }
  }
  if (!parts.length) return [];
  const matchesPart = (part, element) => {
    const tag = part.match(/^[a-z][\w-]*/i)?.[0];
    if (tag && element.tag !== tag.toLowerCase()) return false;
    for (const [, name, doubleQuoted, singleQuoted, bare] of part.matchAll(/\[([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]/g)) {
      const value = element.attrs[name.toLowerCase()];
      const expected = doubleQuoted ?? singleQuoted ?? bare;
      if (value === undefined || (expected !== undefined && value !== expected.trim())) return false;
    }
    const skeleton = part.replace(/\[[^\]]*\]/g, '');
    for (const [, cls] of skeleton.matchAll(/\.([\w-]+)/g)) {
      if (!(element.attrs.class || '').split(/\s+/).includes(cls)) return false;
    }
    for (const [, id] of skeleton.matchAll(/#([\w-]+)/g)) if (element.attrs.id !== id) return false;
    return true;
  };
  const matchesChain = (element, index) => {
    if (!element || !matchesPart(parts[index], element)) return false;
    if (index === 0) return true;
    const relation = combinators[index - 1];
    if (relation === '>') return matchesChain(element.parent, index - 1);
    if (relation === '+') return matchesChain(element.previous, index - 1);
    const side = relation === '~' ? 'previous' : 'parent';
    for (let candidate = element[side]; candidate; candidate = candidate[side]) {
      if (matchesChain(candidate, index - 1)) return true;
    }
    return false;
  };
  return elements.filter(element => matchesChain(element, parts.length - 1));
}

function selectorMatches(selector, elements) {
  return selectorTargets(selector, elements).length > 0;
}

function activeCss(css, elements) {
  const effects = new Set();
  for (const rule of splitCssRules(css)) {
    for (const selector of rule.selectors) {
      const states = selector === ':root' ? [] : selector.match(PSEUDO) ?? [];
      for (const target of selectorTargets(selector, elements)) {
        effects.add(JSON.stringify([target.index, rule.context, states, rule.declarations]));
      }
    }
  }
  return [...effects].sort().join('\n');
}

function changedAppliedTokens(beforeCss, beforeHtml, afterCss, afterHtml) {
  const inspect = (css, html) => {
    const elements = parseHtmlElements(html), roots = new Map(), used = new Set();
    for (const rule of splitCssRules(css)) {
      const active = rule.selectors.some(selector => selector === ':root' || selectorMatches(selector, elements));
      if (!active) continue;
      for (const declaration of rule.declarations) {
        const colon = declaration.indexOf(':');
        const property = declaration.slice(0, colon), value = declaration.slice(colon + 1);
        if (property.startsWith('--') && rule.selectors.includes(':root')) roots.set(property, value);
        if (!rule.selectors.includes(':root')) for (const [, name] of value.matchAll(/var\((--[\w-]+)/g)) used.add(name);
      }
    }
    return {roots, used};
  };
  const before = inspect(beforeCss, beforeHtml), after = inspect(afterCss, afterHtml);
  return [...before.used].filter(name => after.used.has(name) && before.roots.has(name) && after.roots.has(name) && before.roots.get(name) !== after.roots.get(name)).sort();
}

function changedDataAttributes(beforeHtml, afterHtml, beforeCss, afterCss) {
  beforeHtml = markupOnly(beforeHtml);
  afterHtml = markupOnly(afterHtml);
  const beforeElements = parseHtmlElements(beforeHtml), afterElements = parseHtmlElements(afterHtml);
  const beforeRules = splitCssRules(beforeCss), afterRules = splitCssRules(afterCss);
  const attrs = new Set();
  for (const element of [...beforeElements, ...afterElements]) {
    for (const attr of Object.keys(element.attrs)) if (attr.startsWith('data-')) attrs.add(attr);
  }
  const failures = [];
  for (const attr of attrs) {
    const beforeValues = new Set(beforeElements.map(element => element.attrs[attr]).filter(value => value !== undefined));
    const afterValues = new Set(afterElements.map(element => element.attrs[attr]).filter(value => value !== undefined));
    if (beforeValues.size === afterValues.size && [...beforeValues].every(value => afterValues.has(value))) continue;
    const cssReferences = css => css.includes(`[${attr}=`);
    if (!cssReferences(beforeCss) && !cssReferences(afterCss)) continue;
    for (const [elements, rules, values, otherValues, side] of [[beforeElements, beforeRules, beforeValues, afterValues, 'before'], [afterElements, afterRules, afterValues, beforeValues, 'after']]) {
      for (const value of values) {
        if (otherValues.has(value)) continue;
        const consumed = rules.some(rule => rule.selectors.some(selector => selector.includes(`[${attr}=`) && selectorMatches(selector, elements)));
        if (!consumed) failures.push({attr, value, side});
      }
    }
  }
  return failures;
}

function readAppliedSignals(css, html, requiredSignals) {
  const elements = parseHtmlElements(html);
  return requiredSignals.flatMap(({selector, property}) => {
    const declarations = splitCssRules(css)
      .filter(rule => rule.selectors.includes(selector)
        && !rule.context.some(context => /^@media\s*\(\s*max-width\s*:/i.test(context))
        && selectorMatches(selector, elements))
      .flatMap(rule => rule.declarations);
    const value = declarations.map(declaration => {
      const colon = declaration.indexOf(':');
      return declaration.slice(0, colon) === property ? declaration.slice(colon + 1) : null;
    }).find(Boolean);
    return value === undefined ? [] : [{selector, property, value}];
  });
}

/**
 * 의도된 동일 출력 레지스트리 (이유와 실제 증거를 명시)
 */
export const INTENDED_IDENTICAL_CASES = Object.freeze({
  'legacy-palette-with-materials': {
    reason: 'Blueprint 2.7.0에서는 materials.palette가 색상을 결정하므로 최상위 레거시 palette 필드는 무시됨',
    evidenceDiagnostic: 'PALETTE_IGNORED',
    xEffect: 'none',
  },
  'legacy-palette-with-colorPalette': {
    reason: 'Blueprint 2.6.0에서는 colorPalette가 색상을 결정하므로 최상위 레거시 palette 필드는 무시됨',
    evidenceDiagnostic: 'PALETTE_IGNORED',
    xEffect: 'none',
  },
  'profile-validation-only': {
    reason: 'Blueprint 2.6.0 profile은 검증 제약일 뿐 출력 변경 효과가 없음 (x-effect: validation)',
    evidenceDiagnostic: 'PROFILE_NO_OUTPUT_EFFECT',
    xEffect: 'validation',
  },
});

/**
 * 두 출력 간의 실질적인 HTML/CSS 차이를 비교한다.
 * 선택 ID, 주석, 메타데이터만 바뀌고 실질 출력이 동일한 경우 결함(METADATA_ONLY_CHANGE)으로 실패시킨다.
 *
 * @param {object} before - { html, css, tokens?, manifest?, blueprint? }
 * @param {object} after - { html, css, tokens?, manifest?, blueprint? }
 * @param {object} [opts] - { intended?: boolean, expectedCase?: string }
 */
export function compareOutputs(before, after, opts = {}) {
  const {intended = false, expectedCase = null, diagnostics = [], requiredSignals = []} = opts;

  const rawHtmlBefore = before?.html;
  const rawHtmlAfter = after?.html;
  const rawCssBefore = before?.css;
  const rawCssAfter = after?.css;

  if ([rawHtmlBefore, rawHtmlAfter, rawCssBefore, rawCssAfter].some(value => typeof value !== 'string' || !value.trim())) {
    return {ok: false, defect: 'OUTPUT_MISSING', message: '양쪽 출력에 비어 있지 않은 HTML과 CSS가 필요합니다.'};
  }

  const cleanHtmlBefore = normalizeHtml(rawHtmlBefore);
  const cleanHtmlAfter = normalizeHtml(rawHtmlAfter);
  const cleanCssBefore = activeCss(rawCssBefore, parseHtmlElements(rawHtmlBefore));
  const cleanCssAfter = activeCss(rawCssAfter, parseHtmlElements(rawHtmlAfter));

  const htmlDiff = cleanHtmlBefore !== cleanHtmlAfter;
  const cssDiff = cleanCssBefore !== cleanCssAfter;
  const usedTokenDiff = changedAppliedTokens(rawCssBefore, rawHtmlBefore, rawCssAfter, rawHtmlAfter);
  const appliedSignals = readAppliedSignals(rawCssAfter, rawHtmlAfter, requiredSignals);
  const beforeAppliedSignals = readAppliedSignals(rawCssBefore, rawHtmlBefore, requiredSignals);
  if (appliedSignals.length !== requiredSignals.length) {
    return {ok: false, defect: 'UNAPPLIED_CSS_CHANGE', message: '요구한 실제 적용 CSS 신호를 출력에서 찾지 못했습니다.', missingSignals: requiredSignals.filter(required => !appliedSignals.some(signal => signal.selector === required.selector && signal.property === required.property)), appliedSignals};
  }
  const signalDiff = requiredSignals.length > 0 && (beforeAppliedSignals.length !== appliedSignals.length
    || appliedSignals.some((signal, index) => signal.value !== beforeAppliedSignals[index]?.value));
  const substantiveDiff = htmlDiff || cssDiff;

  if (intended) {
    if (substantiveDiff) {
      return {
        ok: false,
        defect: 'UNEXPECTED_OUTPUT_CHANGE',
        message: '의도된 동일 출력이었으나 실제 HTML/CSS 출력이 변경되었습니다.',
        htmlDiff,
        cssDiff,
      };
    }
    const caseInfo = expectedCase ? INTENDED_IDENTICAL_CASES[expectedCase] : null;
    if (!caseInfo || !Array.isArray(diagnostics) || !diagnostics.includes(caseInfo.evidenceDiagnostic)) {
      return {ok: false, defect: 'INTENDED_CASE_UNVERIFIED', message: '동일 출력 예외는 등록된 사례와 실제 서비스 진단 증거가 모두 필요합니다.', evidence: caseInfo?.evidenceDiagnostic ?? null};
    }
    return {
      ok: true,
      changed: false,
      intended: true,
      reason: caseInfo?.reason ?? '의도된 동일 출력',
      evidence: caseInfo?.evidenceDiagnostic ?? null,
    };
  }

  const unappliedSignals = changedDataAttributes(rawHtmlBefore, rawHtmlAfter, rawCssBefore, rawCssAfter);
  if (unappliedSignals.length && !htmlDiff) {
    return {ok: false, defect: 'UNAPPLIED_DOM_SIGNAL', message: '변경된 data 속성 값이 양쪽 실제 출력 CSS 선택자로 소비되지 않습니다.', unappliedSignals};
  }

  // 실질적인 변화가 없는 경우 -> 선택 ID만 바뀌는 회귀 결함 탐지
  if (!substantiveDiff) {
    if (normalizeCssFormatting(rawCssBefore) !== normalizeCssFormatting(rawCssAfter)) {
      return {ok: false, defect: 'UNAPPLIED_CSS_CHANGE', message: 'CSS 출력은 달라졌지만 실제 DOM에 적용되는 선택자·선언 차이는 없습니다.', htmlDiff: false, cssDiff: false};
    }
    return {
      ok: false,
      defect: 'METADATA_ONLY_CHANGE',
      message: '선택 ID·주석·메타데이터만 변경되었고 실질적인 HTML/CSS 출력은 동일합니다 (ADR 0012 §8 D1/D2 회귀).',
      htmlDiff: false,
      cssDiff: false,
      rawHtmlDiff: rawHtmlBefore !== rawHtmlAfter,
      rawCssDiff: rawCssBefore !== rawCssAfter,
    };
  }

  const rootTokenValuesChanged = JSON.stringify(splitCssRules(rawCssBefore).filter(r => r.selectors.includes(':root')).flatMap(r => r.declarations.filter(d => d.startsWith('--')).sort())) !== JSON.stringify(splitCssRules(rawCssAfter).filter(r => r.selectors.includes(':root')).flatMap(r => r.declarations.filter(d => d.startsWith('--')).sort()));
  if (!htmlDiff && rootTokenValuesChanged && usedTokenDiff.length === 0) {
    return {ok: false, defect: 'UNUSED_TOKEN_CHANGE', message: '루트 토큰 값은 달라졌지만 실제 DOM에 적용된 선언에서 사용되는 변경 토큰을 찾지 못했습니다.', cssDiff, tokensDiff: JSON.stringify(before?.tokens) !== JSON.stringify(after?.tokens)};
  }

  return {
    ok: true,
    changed: true,
    htmlDiff,
    cssDiff,
    tokensDiff: JSON.stringify(before?.tokens) !== JSON.stringify(after?.tokens),
    usedTokenDiff,
    ...(requiredSignals.length ? {appliedSignals, beforeAppliedSignals, signalDiff} : {}),
  };
}

/**
 * 기본 saas-landing Blueprint를 생성하여 단일 축 변경을 위한 베이스로 사용한다.
 */
export function getBaselineBlueprint() {
  const assembled = assembleDesign({purpose: 'saas-landing', candidates: 1});
  if (!assembled.ok || !assembled.value.candidates[0]?.value?.blueprint) {
    throw new Error('Failed to assemble baseline blueprint: ' + JSON.stringify(assembled.errors));
  }
  return structuredClone(assembled.value.candidates[0].value.blueprint);
}

/**
 * 기본 work-dashboard Blueprint를 생성한다.
 */
export function getDashboardBlueprint() {
  const assembled = assembleDesign({purpose: 'work-dashboard', candidates: 1});
  if (!assembled.ok || !assembled.value.candidates[0]?.value?.blueprint) {
    throw new Error('Failed to assemble dashboard blueprint: ' + JSON.stringify(assembled.errors));
  }
  return structuredClone(assembled.value.candidates[0].value.blueprint);
}

function getCardDashboardBlueprint() {
  const assembled = assembleDesign({
    purpose: 'work-dashboard', pattern: 'dashboard-grid', candidates: 1,
    components: [
      {base: 'base-component:card-surface', content: {id: 'summary', title: '요약', body: '첫 카드'}},
      {base: 'base-component:card-surface', content: {id: 'activity', title: '활동', body: '둘째 카드'}},
    ],
  }, {include: ['blueprint']});
  if (!assembled.ok || !assembled.value.candidates[0]?.value?.blueprint) {
    throw new Error('Failed to assemble card dashboard blueprint: ' + JSON.stringify(assembled.errors));
  }
  return structuredClone(assembled.value.candidates[0].value.blueprint);
}

/**
 * 9개 축에 대한 실제 출력 차이 검증을 수행한다.
 */
export function verifyAllAxes(customOptions = {}) {
  const startTime = Date.now();
  const baseBp = structuredClone(customOptions.baselineBlueprint ?? getBaselineBlueprint());
  const dashBp = structuredClone(customOptions.dashboardBlueprint ?? getDashboardBlueprint());
  const results = {
    totalAxes: REQUIRED_AXES.length, verifiedAxes: 0, axisReports: {},
    totalComparisons: 0, totalSubstantiveDiffs: 0, skippedItems: [], defects: [], durationMs: 0,
  };

  const compiled = bp => compileBlueprint(bp, {include: ['html', 'css', 'tokens']});
  const comparePair = (axis, ids, left, right, requiredSignals = []) => {
    const a = left?.html !== undefined ? {ok: true, value: left} : compiled(left);
    const b = right?.html !== undefined ? {ok: true, value: right} : compiled(right);
    if (!a.ok || !b.ok) {
      const errors = [...(a.errors ?? []), ...(b.errors ?? [])];
      results.defects.push({axis, candidates: ids, defect: 'CANDIDATE_COMPILE_REJECTED', errors});
      return {verified: false, comparisons: 0, diffs: 0, errors};
    }
    const comparison = compareOutputs(a.value, b.value, {requiredSignals});
    if (!comparison.ok) {
      results.defects.push({axis, candidates: ids, defect: comparison.defect, message: comparison.message, evidence: comparison});
      return {verified: false, comparisons: 1, diffs: 0, evidence: comparison};
    }
    return {verified: true, comparisons: 1, diffs: 1, evidence: comparison};
  };
  const cases = [
    ['palette', ['palette:slate-neutral', 'palette:ocean-cool'], (a, b) => { a.materials.palette = 'palette:slate-neutral'; b.materials.palette = 'palette:ocean-cool'; }],
    ['subtokenSet', ['subtoken-set:standard', 'subtoken-set:tinted'], (a, b) => { a.materials.palette = b.materials.palette = 'palette:ocean-cool'; a.materials.subtokenSet = 'subtoken-set:standard'; b.materials.subtokenSet = 'subtoken-set:tinted'; }],
    ['typeSystem', ['type-system:mkt-launch', 'type-system:doc-modern'], (a, b) => { a.materials.typeSystem = 'type-system:mkt-launch'; b.materials.typeSystem = 'type-system:doc-modern'; }],
    ['componentVariant', ['hero:split', 'hero:product'], (a, b) => { const heroA = a.tree.children.find(n => n.type === 'hero'), heroB = b.tree.children.find(n => n.type === 'hero'); if (!heroA || !heroB) throw new Error('Baseline has no hero component'); heroA.visual = heroB.visual = 'chart'; heroA.variant = 'split'; heroB.variant = 'product'; }],
    ['visualFamily', ['family:soft', 'family:bold'], (a, b) => { a.materials.families = {'base-component:card-surface': 'family:soft'}; b.materials.families = {'base-component:card-surface': 'family:bold'}; }],
    ['layout', ['layout:bento', 'layout:equal-grid'], null],
    ['density', ['compact', 'spacious'], (a, b) => { a.density = 'compact'; b.density = 'spacious'; }],
    ['surface', ['surface:soft-layered', 'surface:tonal-sheet'], (a, b) => { a.materials.surface = 'surface:soft-layered'; b.materials.surface = 'surface:tonal-sheet'; }],
    ['motion', ['motion:calm', 'motion:expressive'], (a, b) => { a.materials.motion = 'motion:calm'; b.materials.motion = 'motion:expressive'; }],
  ];
  const requestedAxes = new Set(customOptions.axes ?? REQUIRED_AXES);

  for (const [axis, ids, mutate] of cases) {
    if (!requestedAxes.has(axis)) {
      const defect = {axis, defect: 'AXIS_NOT_VERIFIED'};
      results.defects.push(defect);
      results.axisReports[axis] = {traversed: 0, comparisons: 0, diffs: 0, verified: false};
      continue;
    }
    let left, right;
    if (axis === 'layout') {
      const options = {density: 'comfortable', mode: 'light', visual: 'family:quiet', context: 'general'};
      const a = assembleLayoutSpecimen(ids[0], options);
      const b = a.ok ? assembleLayoutSpecimen(ids[1], {
        ...options,
        fills: a.value.fills.map(fill => ({...fill, slot: fill.slot === 'tiles' ? 'items' : fill.slot})),
      }) : a;
      if (!a.ok || !b.ok) {
        const errors = a.ok ? b.errors : a.errors;
        results.defects.push({axis, candidates: ids, defect: 'CANDIDATE_QUERY_REJECTED', errors});
        results.axisReports[axis] = {traversed: 2, comparisons: 0, diffs: 0, verified: false, errors};
        continue;
      }
      left = a.value; right = b.value;
      if (!left || !right) {
        const defect = {axis, candidates: ids, defect: 'CANDIDATE_OUTPUT_MISSING'};
        results.defects.push(defect);
        results.axisReports[axis] = {traversed: 2, comparisons: 0, diffs: 0, verified: false};
        continue;
      }
    } else {
      left = structuredClone(axis === 'visualFamily' ? getCardDashboardBlueprint() : baseBp);
      right = structuredClone(left);
      mutate(left, right);
    }
    const requiredSignals = axis === 'componentVariant' ? [
      {selector: '.kit-hero[data-variant=product][data-visual]', property: 'grid-template-columns'},
      {selector: '.kit-hero[data-variant=product] .kit-hero-visual', property: 'order'},
    ] : [];
    const report = comparePair(axis, ids, left, right, requiredSignals);
    results.axisReports[axis] = {candidates: ids, traversed: 2, comparisons: report.comparisons, diffs: report.diffs, verified: report.verified, evidence: report.evidence, errors: report.errors};
    results.totalComparisons += report.comparisons;
    results.totalSubstantiveDiffs += report.diffs;
    if (report.verified) results.verifiedAxes++;
  }

  results.durationMs = Date.now() - startTime;
  return results;
}

// CLI 실행 시
if (process.argv[1] === import.meta.filename) {
  try {
    const report = verifyAllAxes();
    console.log(`\n=== Actual Output Test Verification Summary ===`);
    console.log(`Total Axes Required: ${report.totalAxes}`);
    console.log(`Axes Fully Verified: ${report.verifiedAxes} / ${report.totalAxes}`);
    console.log(`Total Pairwise Comparisons: ${report.totalComparisons}`);
    console.log(`Total Substantive Differences: ${report.totalSubstantiveDiffs}`);
    console.log(`Skipped Incompatible Items: ${report.skippedItems.length}`);
    console.log(`Detected Regression Defects: ${report.defects.length}`);
    console.log(`Execution Duration: ${report.durationMs}ms`);

    for (const [axis, data] of Object.entries(report.axisReports)) {
      console.log(`  - [${data.verified ? 'PASS' : 'FAIL'}] ${axis}: traversed=${data.traversed}, comparisons=${data.comparisons}, diffs=${data.diffs}`);
    }

    if (report.defects.length > 0 || report.verifiedAxes !== report.totalAxes) {
      console.error('\nVerification FAILED: Regressions or missing axes detected.');
      process.exitCode = 1;
    } else {
      console.log('\nVerification PASSED: All 9 axes produce substantive output differences.');
    }
  } catch (err) {
    console.error('Verification crashed:', err);
    process.exitCode = 1;
  }
}
