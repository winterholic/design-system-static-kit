/**
 * 플랫폼 구간 기준선(docs/platform/wbs.md 공통 규칙 "성과 보고"). 등록 수량이 아니라 조립해 본 결과로 센다.
 *
 *   실제 조립 가능 조합  (목적 패턴 × 셸 × 폭 × 밀도 × 모드) × (팔레트 × 세트 × 타이포 × 패밀리) 중 관계 평가·색 결합·서체 한도를 통과하는 수.
 *                         렌더 없이 계산한다(축 금지 X01 등은 forbids 관계로 평가).
 *   검증된 조합          실제로 assemblePage로 조립해 품질 검사(대비·변수 누락·서체 한도·페이지 검증기)를 통과한 요청 수와 서로 다른 출력 수.
 *                         재료 조합(팔레트·세트·타이포·패밀리 × 모드)마다 패턴 대표 콘텐츠로 한 번씩, 그리고 레이아웃 축(셸·폭·밀도)은 1순위 재료 조합으로 펼쳐 센다.
 *   고유 색 토큰 집합 수, 고유 서체 짝 수, 고유 시각 패밀리 수
 *   등록 목적 패밀리 수와 품질 검증된 대표 페이지 출력의 고유 목적 패밀리 수(별도 집계)
 *
 * 결과는 결정적이다(시각·난수·git revision 없음). 다른 작업자의 재료가 main에 들어오면 다시 측정해 baseline.json을 갱신한다.
 */
import {createHash} from 'node:crypto';
import {createPlatform, assemblePage, bindColor, bindType, axisIds, materialAxisIds, PURPOSES, PLATFORM_CONTRACT_VERSION} from '../../src/platform/index.mjs';
import {CLOSED_PAIRS} from '../../src/platform/contract.mjs';
import {PATTERNS} from '../../src/profiles/data.mjs';
import {templates, pageTypes, axes} from '../../src/catalog/index.mjs';
import {normalizePageRequest, planPage} from '../../src/platform/page-content.mjs';
import {selectStyleMaterials, exploreCandidates, evaluateCombo, assembleCombo} from '../../src/platform/page.mjs';
import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {fileURLToPath} from 'node:url';

const hash = v => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex').slice(0, 16);
const sortObj = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const MODES = ['light', 'dark'];
export const VERIFIED_FACTORS = Object.freeze(['mode', 'palette', 'subtokenSet', 'typeSystem', 'family']);

export function countAttemptedCombinations({modes, shells, widths, densities, palettes, sets, types, families}) {
  return modes * shells * widths * densities * palettes * sets * types * families;
}

/** Deterministic greedy set cover over already-allowed complete material tuples. */
export function buildAllPairsCoveringSample(candidateRows, factors = VERIFIED_FACTORS) {
  const valueKey = value => JSON.stringify(value);
  const tupleKey = row => JSON.stringify(factors.map(factor => row[factor] ?? null));
  const rows = [...new Map(candidateRows.map(row => [tupleKey(row), Object.fromEntries(factors.map(factor => [factor, row[factor] ?? null]))])).entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, row]) => row);
  if (!rows.length) return {rows: [], candidateCount: 0, pairCount: 0};

  const pairsFor = row => {
    const pairs = [];
    for (let i = 0; i < factors.length; i++) for (let j = i + 1; j < factors.length; j++) {
      pairs.push(JSON.stringify([factors[i], valueKey(row[factors[i]]), factors[j], valueKey(row[factors[j]])]));
    }
    return pairs;
  };
  const rowPairs = new Array(rows.length), rowsByPair = new Map(), pairUniverse = new Set();
  const valueUniverse = new Map(factors.map(factor => [factor, new Set()]));
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index], pairs = pairsFor(row);
    rowPairs[index] = pairs;
    for (const factor of factors) valueUniverse.get(factor).add(valueKey(row[factor]));
    for (const pair of pairs) {
      pairUniverse.add(pair);
      if (!rowsByPair.has(pair)) rowsByPair.set(pair, []);
      rowsByPair.get(pair).push(index);
    }
  }

  const scores = rowPairs.map(pairs => pairs.length), selected = new Uint8Array(rows.length), heap = [];
  const before = (a, b) => a.score > b.score || (a.score === b.score && a.index < b.index);
  const push = entry => {
    let index = heap.length; heap.push(entry);
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (before(heap[parent], entry)) break;
      heap[index] = heap[parent]; index = parent;
    }
    heap[index] = entry;
  };
  const pop = () => {
    const first = heap[0], last = heap.pop();
    if (heap.length) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1, right = left + 1;
        if (left >= heap.length) break;
        let child = right < heap.length && before(heap[right], heap[left]) ? right : left;
        if (before(last, heap[child])) break;
        heap[index] = heap[child]; index = child;
      }
      heap[index] = last;
    }
    return first;
  };
  for (let index = 0; index < rows.length; index++) push({index, score: scores[index]});

  const covered = new Set(), selectedIndexes = [];
  while (covered.size < pairUniverse.size) {
    let choice;
    while (heap.length) {
      const entry = pop();
      if (!selected[entry.index] && entry.score === scores[entry.index]) { choice = entry.index; break; }
    }
    if (choice === undefined) throw new Error('all-pairs greedy cover could not cover every feasible pair');
    selected[choice] = 1; selectedIndexes.push(choice);
    for (const pair of rowPairs[choice]) {
      if (covered.has(pair)) continue;
      covered.add(pair);
      for (const index of rowsByPair.get(pair)) {
        if (selected[index]) continue;
        scores[index]--;
        push({index, score: scores[index]});
      }
    }
  }

  // Drop any row whose pairs are all covered by other selected rows. This keeps every
  // returned row necessary, so deleting one is a meaningful coverage regression.
  const selectedPairCounts = new Map();
  for (const index of selectedIndexes) for (const pair of rowPairs[index]) selectedPairCounts.set(pair, (selectedPairCounts.get(pair) ?? 0) + 1);
  const minimalIndexes = [...selectedIndexes];
  for (let position = minimalIndexes.length - 1; position >= 0; position--) {
    const index = minimalIndexes[position];
    if (!rowPairs[index].every(pair => selectedPairCounts.get(pair) > 1)) continue;
    minimalIndexes.splice(position, 1);
    for (const pair of rowPairs[index]) selectedPairCounts.set(pair, selectedPairCounts.get(pair) - 1);
  }

  const sample = minimalIndexes.map(index => rows[index]);
  const samplePairs = new Set(sample.flatMap(pairsFor));
  const sampleValues = new Map(factors.map(factor => [factor, new Set(sample.map(row => valueKey(row[factor])))]));
  if (samplePairs.size !== pairUniverse.size || [...pairUniverse].some(pair => !samplePairs.has(pair))) throw new Error('all-pairs greedy cover omitted a feasible value pair');
  for (const factor of factors) if ([...valueUniverse.get(factor)].some(value => !sampleValues.get(factor).has(value))) throw new Error(`all-pairs greedy cover omitted a ${factor} value`);
  return {rows: sample, candidateCount: rows.length, pairCount: pairUniverse.size};
}

/**
 * 관계 그래프의 전체 집합 평가를 필요한 boolean 판정으로 인수분해한다.
 * requires는 전체 선택 집합에 대해 확인하고, 나머지 pair 관계·check·닫힌 쌍은
 * 함수 호출 범위에서 재사용한다. 반환값은 graph.evaluate(ids, ctx).ok와 같다.
 */
export function createRelationEvaluator(graph, registry) {
  const requiredByMaterial = new Map(), pairCompatibility = new Map();
  const contextKey = ctx => JSON.stringify(ctx);
  const requires = (id, ctx, ctxKey) => {
    const key = JSON.stringify([id, ctxKey]);
    if (!requiredByMaterial.has(key)) requiredByMaterial.set(key, graph.from(id, {type: 'requires', ctx}).map(edge => edge.to));
    return requiredByMaterial.get(key);
  };
  const pairOk = (a, b, ctx, ctxKey) => {
    const key = JSON.stringify([a, b, ctxKey]);
    if (pairCompatibility.has(key)) return pairCompatibility.get(key);
    const edges = graph.between(a, b, ctx);
    const checks = graph.runChecks(a, b, ctx);
    const closed = CLOSED_PAIRS.some(([x, y]) => {
      const ka = registry.get(a)?.kind, kb = registry.get(b)?.kind;
      return (ka === x && kb === y) || (ka === y && kb === x);
    });
    const ok = !edges.some(edge => edge.type === 'forbids')
      && !checks.some(check => !check.ok)
      && (!closed || edges.some(edge => edge.type === 'compatible') || checks.some(check => check.ok));
    pairCompatibility.set(key, ok);
    return ok;
  };
  return (ids, ctx = {}) => {
    const selected = [...new Set(ids)].sort();
    const selectedSet = new Set(selected), ctxKey = contextKey(ctx);
    for (const id of selected) if (requires(id, ctx, ctxKey).some(target => !selectedSet.has(target))) return false;
    for (let i = 0; i < selected.length; i++) for (let j = i + 1; j < selected.length; j++) {
      if (!pairOk(selected[i], selected[j], ctx, ctxKey)) return false;
    }
    return true;
  };
}

/** 패턴별 대표 콘텐츠. 데이터 양이 배치에 닿도록 패턴마다 다른 구조를 쓴다. */
const rows = n => Array.from({length: n}, (_, i) => [`작업 ${i + 1}`, `담당 ${i % 5}`, ['진행', '완료', '대기'][i % 3]]);
const kpis = n => Array.from({length: n}, (_, i) => ({label: `지표 ${i + 1}`, value: String(10 + i), trend: i % 2 ? 'down' : 'up', delta: `+${i}`, detail: '지난주 대비'}));
const card = (id, title) => ({base: 'base-component:card-surface', content: {id, title, body: `${title} 요약`}});
export const REPRESENTATIVE = Object.freeze({
  'dashboard-grid': {purpose: 'work-dashboard', components: [card('summary-a', '요약 A'), card('summary-b', '요약 B')], content: {title: '운영 현황', kpis: kpis(4), charts: [{preset: 'chart-preset:erp-quarterly-revenue'}], table: {title: '작업', columns: ['작업', '담당', '상태'], rows: rows(8)}}},
  'erp-workspace': {purpose: 'work-dashboard', components: [card('note-a', '메모 A'), card('note-b', '메모 B')], content: {title: '작업 목록', kpis: kpis(4), table: {title: '작업', columns: ['작업', '담당', '상태'], rows: rows(30)}}},
  'marketing-landing': {purpose: 'saas-landing', content: {hero: {title: '제품을 빠르게', body: '설명', action: {label: '시작'}}, features: Array.from({length: 6}, (_, i) => ({title: `기능 ${i + 1}`, body: `설명 ${i + 1}`})), faq: [{question: '질문 1', answer: '답 1'}, {question: '질문 2', answer: '답 2'}], cta: {title: '지금 시작', action: {label: '무료로 시작'}}}},
  'editorial-article': {purpose: 'editorial-docs', content: {title: '글 제목', lead: '리드 문단', sections: [{title: '첫째', body: '본문 하나'}, {title: '둘째', body: '본문 둘'}, {title: '셋째', body: '본문 셋'}]}},
  'docs-reference': {purpose: 'editorial-docs', content: {title: '문서', sections: Array.from({length: 6}, (_, i) => ({title: `항목 ${i + 1}`, body: `설명 ${i + 1}`}))}},
  'commerce-listing': {purpose: 'commerce', content: {title: '상품', products: Array.from({length: 8}, (_, i) => ({title: `상품 ${i + 1}`, price: `${(i + 1) * 1000}원`, meta: '분류'}))}},
});

/** 패밀리 구성원을 쓰는 패턴만 패밀리 축을 곱한다(요청 컴포넌트가 있거나 랜딩의 기능 카드가 자동 승격되는 경우). */
const patternsOf = only => Object.entries(REPRESENTATIVE).filter(([pattern]) => !only || only.includes(pattern)).map(([pattern, r]) => ({pattern, components: [], ...r, usesFamily: Boolean(r.components?.length) || r.purpose === 'saas-landing'}));

/** Count layout combinations using the multiplicity of each already accepted material tuple.
 * Palette/set compatibility has already been evaluated; layout relations see only type/family axes.
 */
export function countPreparedLayouts(rows, layout, context, registry, relationOk) {
  const groups = new Map();
  for (const row of rows) {
    const key = JSON.stringify([row.mode, row.typeSystem, row.family]);
    const existing = groups.get(key);
    if (existing) existing.count++;
    else groups.set(key, {
      mode: row.mode, count: 1,
      axes: [...materialAxisIds(registry.get(row.typeSystem)), ...(row.family ? materialAxisIds(registry.get(row.family)) : [])],
    });
  }
  let count = 0;
  const cache = new Map();
  for (const group of groups.values()) for (const shell of layout.shells) for (const width of layout.widths) for (const density of layout.densities) {
    const a = {shell, width, density, mode: group.mode};
    const key = JSON.stringify([a, group.axes]);
    if (!cache.has(key)) cache.set(key, relationOk([...axisIds(a), ...group.axes], {context, mode: group.mode, density}));
    if (cache.get(key)) count += group.count;
  }
  return count;
}

/** Prepare each all-pairs plan and exact layout count once, before spawning workers. */
export function prepareVerifiedSamplingPlans(env, only = null) {
  const reg = env.registry, list = kind => reg.list(kind);
  const palettes = list('palette'), sets = list('subtoken-set'), types = list('type-system'), families = list('family');
  const colorOk = new Map(), typeOk = new Map();
  for (const palette of palettes) for (const set of sets) for (const mode of MODES) colorOk.set(`${palette.id}|${set.id}|${mode}`, bindColor(palette, set, mode).ok);
  for (const type of types) typeOk.set(type.id, bindType(type).ok);
  const relationOk = createRelationEvaluator(env.graph, reg), base = 'base-component:card-surface';
  const familiesFor = context => families.filter(family => family.contexts.includes('any') || family.contexts.includes(context));
  const plans = {};
  for (const {pattern, usesFamily} of patternsOf(only)) {
    const layout = layoutAxes(pattern), context = layout.pageType;
    const openTypes = types.filter(type => (type.contexts.includes('any') || type.contexts.includes(context)) && typeOk.get(type.id));
    const fs = usesFamily ? familiesFor(context).filter(family => family.members[base]) : [];
    const familyChoices = fs.length ? fs : [null];
    const candidateRows = [];
    let originalMaterialCombinations = 0;
    for (const mode of MODES) for (const palette of palettes) for (const set of sets) {
      if (!(set.contexts.includes('any') || set.contexts.includes(context)) || !colorOk.get(`${palette.id}|${set.id}|${mode}`)) continue;
      for (const type of openTypes) for (const family of familyChoices) {
        originalMaterialCombinations++;
        const ids = [palette.id, set.id, type.id, ...(family ? [family.id, base] : [])];
        if (relationOk(ids, {context, mode})) candidateRows.push({mode, palette: palette.id, subtokenSet: set.id, typeSystem: type.id, family: family?.id ?? null});
      }
    }
    const sample = buildAllPairsCoveringSample(candidateRows);
    const open = m => m.contexts.includes('any') || m.contexts.includes(context);
    const counts = {
      attempted: countAttemptedCombinations({modes: MODES.length, shells: layout.shells.length, widths: layout.widths.length, densities: layout.densities.length, palettes: palettes.length, sets: sets.filter(open).length, types: types.filter(open).length, families: familyChoices.length}),
      assemblable: countPreparedLayouts(candidateRows, layout, context, reg, relationOk),
    };
    plans[pattern] = {
      counts,
      originalMaterialCombinations,
      feasibleMaterialCombinations: sample.candidateCount,
      sampledMaterialCombinations: sample.rows.length,
      coveredAllowedPairs: sample.pairCount,
      rows: sample.rows,
    };
  }
  return plans;
}

/** Pattern workers repeat whole-pattern relation counts; merge those once and combine verified fingerprints exactly. */
export function mergePlatformSections(sections) {
  if (!sections.length) throw new Error('mergePlatformSections requires at least one section');
  const out = structuredClone(sections[0]);
  const details = sections.map(section => section.__mergeDetails);
  if (details.some(item => !item)) throw new Error('parallel platform section is missing merge details');
  const patternKeys = [...new Set(details.flatMap(item => Object.keys(item.attemptedByPattern)))].sort();
  out.assemblable.attempted = patternKeys.reduce((sum, pattern) => sum + details.find(item => item.attemptedByPattern[pattern] !== undefined).attemptedByPattern[pattern], 0);
  out.assemblable.assemblable = patternKeys.reduce((sum, pattern) => sum + details.find(item => item.assemblableByPattern[pattern] !== undefined).assemblableByPattern[pattern], 0);
  out.assemblable.perPattern = Object.fromEntries(patternKeys.map(pattern => {
    const entries = sections.map(section => section.assemblable.perPattern[pattern]).filter(Boolean);
    return [pattern, {...entries[0], verified: entries.reduce((sum, entry) => sum + entry.verified, 0)}];
  }));
  out.verified.attempted = sections.reduce((sum, section) => sum + section.verified.attempted, 0);
  out.verified.verified = sections.reduce((sum, section) => sum + section.verified.verified, 0);
  out.verified.sampling = {
    strategy: 'deterministic-greedy-all-pairs',
    factors: VERIFIED_FACTORS,
    byPattern: Object.fromEntries(patternKeys.map(pattern => {
      const entries = details.map(item => item.samplingByPattern?.[pattern]).filter(Boolean);
      if (!entries.length) throw new Error(`parallel platform section is missing sampling metadata for ${pattern}`);
      const invariant = ['originalMaterialCombinations', 'feasibleMaterialCombinations', 'sampledMaterialCombinations', 'coveredAllowedPairs'];
      for (const key of invariant) if (entries.some(entry => entry[key] !== entries[0][key])) throw new Error(`parallel platform sampling metadata disagrees for ${pattern}.${key}`);
      return [pattern, {...entries[0], layoutCombinations: entries.reduce((sum, entry) => sum + entry.layoutCombinations, 0)}];
    })),
    note: '모든 값 쌍은 색 결합과 전체 관계 평가를 통과한 material tuple에서 정의한다. 표본 전부를 실제 조립·품질 검사한다. 레이아웃 축은 기존대로 정확히 펼친다.',
  };
  const union = key => [...new Set(details.flatMap(item => item[key]))];
  out.verified.distinctOutputs = union('outputs').length;
  out.verified.failures = Object.fromEntries([...new Set(sections.flatMap(section => Object.keys(section.verified.failures)))].sort().map(code => [code, sections.reduce((sum, section) => sum + (section.verified.failures[code] ?? 0), 0)]));
  const styles = out.distinct.styleMaterials;
  for (const kind of ['surface', 'motion', 'background', 'media', 'state-pattern']) {
    const rows = sections.map(section => section.distinct.styleMaterials[kind]);
    styles[kind] = {...rows[0], attempted: rows.reduce((sum, row) => sum + row.attempted, 0), verified: rows.reduce((sum, row) => sum + row.verified, 0), usedInOutput: rows.reduce((sum, row) => sum + row.usedInOutput, 0), rejectedCases: rows.flatMap(row => row.rejectedCases).sort((a, b) => a.pattern.localeCompare(b.pattern) || a.material.localeCompare(b.material))};
  }
  styles.distinctOutputs = union('styleOutputs').length;
  const purposes = union('purposes').sort();
  out.distinct.purposeFamilies = {verified: purposes.length, ids: purposes};
  out.distinct.verifiedColorTokenSets = {light: union('lightColors').length, dark: union('darkColors').length};
  out.distinct.verifiedFacePairs = union('faces').length;
  out.distinct.verifiedFamilies = union('families').length;
  delete out.__mergeDetails;
  return out;
}

function runPlatformWorker(workerData) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(new URL('./platform-baseline-worker.mjs', import.meta.url)), {workerData});
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', code => { if (code !== 0) reject(new Error(`platform baseline worker exited with code ${code}`)); });
  });
}

/** Run full representative-page validation in parallel shards; no combination or quality check is sampled out. */
// Each shard repeats registry creation and color gates, but uses the shared exact pattern counts.
// Bound workers to the actual CPU allocation and keep a small number of shards
// per pattern on CI runners; large local machines can still opt into more.
export async function platformSectionParallel({maxWorkers = Math.min(availableParallelism(), 48), shardsPerPattern = Math.min(12, Math.max(2, Math.ceil(maxWorkers / Object.keys(REPRESENTATIVE).length) * 2))} = {}) {
  if (!Number.isInteger(maxWorkers) || maxWorkers < 1 || !Number.isInteger(shardsPerPattern) || shardsPerPattern < 1) throw new Error('parallel platform section requires positive integer worker and shard counts');
  const patterns = Object.keys(REPRESENTATIVE);
  const verifiedSamplePlans = prepareVerifiedSamplingPlans(createPlatform());
  const jobs = patterns.flatMap(pattern => Array.from({length: shardsPerPattern}, (_, index) => ({pattern, verifiedShard: {index, count: shardsPerPattern}, verifiedSamplePlan: verifiedSamplePlans[pattern], includeMergeDetails: true})));
  const results = new Array(jobs.length);
  let next = 0;
  const workerLoop = async () => {
    while (next < jobs.length) {
      const index = next++;
      results[index] = await runPlatformWorker(jobs[index]);
    }
  };
  await Promise.all(Array.from({length: Math.min(maxWorkers, jobs.length)}, workerLoop));
  return mergePlatformSections(results);
}

/** 패턴이 허용하는 셸·폭·밀도(구형 페이지 유형 제한 포함). */
function layoutAxes(patternId) {
  const p = PATTERNS[patternId], tpl = templates[p.template], pt = pageTypes[tpl.pageType];
  return {pageType: tpl.pageType, shells: p.shells.filter(s => pt.shells.includes(s)), widths: p.widths.filter(w => !pt.widths || pt.widths.includes(w)), densities: [...axes.density]};
}

function pageFingerprintHash(text) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

function pageFingerprint(value, colorVars) {
  const decl = name => [...value.css.matchAll(new RegExp(`--kit-${name}:([^;}]+)`, 'g'))].at(-1)?.[1] ?? null;
  return {
    color: pageFingerprintHash(JSON.stringify(Object.fromEntries(Object.entries(colorVars).sort(([a], [b]) => a.localeCompare(b))))),
    face: pageFingerprintHash(JSON.stringify([decl('heading'), decl('font')])),
    output: pageFingerprintHash(value.css + value.html),
  };
}

/** Build the page plan/style once per material-independent request; every material tuple still runs relation, render and quality checks. */
export function assembleVerifiedPage(request, env, preparedCache = new Map()) {
  const normalized = normalizePageRequest(request);
  if (normalized.diagnostics.length) return {ok: false, diagnostics: normalized.diagnostics, candidates: []};
  const intent = normalized.intent;
  const planRequest = {...request};
  for (const key of ['palette', 'subtokenSet', 'typeSystem', 'families']) delete planRequest[key];
  const planKey = JSON.stringify(planRequest);
  let prepared = preparedCache.get(planKey);
  if (!prepared) {
    const planned = planPage(intent, env);
    if (!planned.plan) return {ok: false, diagnostics: planned.diagnostics, candidates: []};
    const style = selectStyleMaterials(planned.plan, intent, env);
    if (style.diagnostics.length) return {ok: false, diagnostics: style.diagnostics, candidates: []};
    planned.plan.style = style.selection;
    prepared = {plan: planned.plan};
    preparedCache.set(planKey, prepared);
  }
  const plan = prepared.plan;
  const explored = exploreCandidates(plan, intent, env);
  if (!explored.combos.length) return {ok: false, diagnostics: explored.diagnostics, candidates: []};
  const evaluated = explored.combos.map(combo => ({combo, ...evaluateCombo(plan, intent, env, combo)}));
  const passing = evaluated.filter(item => item.relations.ok).sort((a, b) => b.score - a.score || JSON.stringify(a.selection).localeCompare(JSON.stringify(b.selection)));
  if (!passing.length) {
    const violations = evaluated[0].relations.violations;
    return {ok: false, diagnostics: violations.map(v => ({code: v.code, severity: 'error', message: `${v.from} × ${v.to}: ${v.reason}`})), candidates: []};
  }
  const item = passing[0], assembled = assembleCombo(plan, intent, env, item.combo, item);
  if (!assembled.ok) return {ok: false, diagnostics: assembled.diagnostics, candidates: []};
  return {ok: true, diagnostics: assembled.diagnostics, candidates: [{quality: assembled.quality, selection: item.selection, value: assembled.value, fingerprint: pageFingerprint(assembled.value, assembled.colorVars)}]};
}

/** env와 only(패턴 id 목록)는 시험용이다. 기준선은 기본값(등록된 전체 재료, 모든 대표 패턴)으로 잰다. */
export function platformSection({env = createPlatform(), only = null, verifiedShard = null, verifiedSamplePlanByPattern = null, includeMergeDetails = false} = {}) {
  const reg = env.registry;
  const list = k => reg.list(k);
  const palettes = list('palette'), sets = list('subtoken-set'), types = list('type-system'), families = list('family'), purposeFamilies = list('purpose-family'), contexts = list('style-context');

  // ---- 색 토큰 집합·서체 짝: 결합이 통과하는 것만 센다 ----
  const colorOk = new Map(), colorSets = {light: new Set(), dark: new Set()}, colorFailures = {};
  for (const p of palettes) for (const s of sets) for (const mode of MODES) {
    const r = bindColor(p, s, mode), key = `${p.id}|${s.id}|${mode}`;
    colorOk.set(key, r.ok);
    if (r.ok) colorSets[mode].add(hash(r.vars)); else { const why = r.error?.code ?? 'P_COLOR_CONTRAST'; colorFailures[why] = (colorFailures[why] ?? 0) + 1; }
  }
  const facePairs = new Set(), typeOk = new Map();
  for (const t of types) { const r = bindType(t); typeOk.set(t.id, r.ok); if (r.ok) facePairs.add(hash([r.vars['--kit-heading'], r.vars['--kit-font']])); }

  // ---- 실제 조립 가능 조합(렌더 없이) ----
  const base = 'base-component:card-surface';
  const familiesFor = ctx => families.filter(f => f.contexts.includes('any') || f.contexts.includes(ctx));
  const perPattern = {}, attemptedByPattern = {}, assemblableByPattern = {}, verifiedSamplingByPattern = {};
  let assemblable = 0, attempted = 0;
  const layoutRelOk = new Map();
  const relationOk = createRelationEvaluator(env.graph, reg);
  const layoutOk = (ctx, a, axisIdsOfMaterials) => {
    const k = JSON.stringify([a, axisIdsOfMaterials]);
    if (!layoutRelOk.has(k)) layoutRelOk.set(k, relationOk([...axisIds(a), ...axisIdsOfMaterials], {context: ctx, mode: a.mode, density: a.density}));
    return layoutRelOk.get(k);
  };
  for (const {pattern, purpose, usesFamily} of patternsOf(only)) {
    const L = layoutAxes(pattern), ctx = L.pageType;
    const prepared = verifiedSamplePlanByPattern?.[pattern];
    if (prepared?.counts) {
      const {counts, ...sample} = prepared;
      perPattern[pattern] = {purpose, assemblable: counts.assemblable, layoutAxes: {shells: L.shells.length, widths: L.widths.length, densities: L.densities.length}};
      attemptedByPattern[pattern] = counts.attempted;
      assemblableByPattern[pattern] = counts.assemblable;
      attempted += counts.attempted; assemblable += counts.assemblable;
      verifiedSamplingByPattern[pattern] = {...sample, layoutCombinations: 0};
      continue;
    }
    const ts = types.filter(t => (t.contexts.includes('any') || t.contexts.includes(ctx)) && typeOk.get(t.id));
    const fs = usesFamily ? familiesFor(ctx).filter(f => f.members[base]) : [];
    const famChoices = fs.length ? fs : [null];
    let n = 0, tried = 0;
    const openSets = sets.filter(x => x.contexts.includes('any') || x.contexts.includes(ctx)), openTypes = types.filter(t => t.contexts.includes('any') || t.contexts.includes(ctx));
    // 시도한 수: 걸러 내기 전의 전체 곱(모드 × 레이아웃 × 팔레트 × 세트 × 타이포 × 패밀리). 통과한 수와 비교해 얼마나 막혔는지 보인다.
    tried += countAttemptedCombinations({
      modes: MODES.length, shells: L.shells.length, widths: L.widths.length, densities: L.densities.length,
      palettes: palettes.length, sets: openSets.length, types: openTypes.length, families: famChoices.length,
    });
    const feasibleMaterialRows = verifiedSamplePlanByPattern ? null : [];
    let originalMaterialCombinations = 0;
    for (const mode of MODES) {
      const tuples = new Map(); // type/family axes are independent of palette and subtoken set
      for (const p of palettes) for (const s of sets) if ((s.contexts.includes('any') || s.contexts.includes(ctx)) && colorOk.get(`${p.id}|${s.id}|${mode}`)) for (const t of ts) for (const f of famChoices) {
        originalMaterialCombinations++;
        // 관계 평가: 재료 사이(금지·계산 관계)는 레이아웃과 무관하다
        const ids = [p.id, s.id, t.id, ...(f ? [f.id, base] : [])];
        if (relationOk(ids, {context: ctx, mode})) {
          const key = JSON.stringify([t.id, f?.id ?? null]);
          const group = tuples.get(key);
          if (group) group.count++;
          else tuples.set(key, {count: 1, axes: [...materialAxisIds(t), ...(f ? materialAxisIds(f) : [])]});
          feasibleMaterialRows?.push({mode, palette: p.id, subtokenSet: s.id, typeSystem: t.id, family: f?.id ?? null});
        }
      }
      for (const shell of L.shells) for (const width of L.widths) for (const density of L.densities) {
        const a = {shell, width, density, mode};
        for (const group of tuples.values()) { if (layoutOk(ctx, a, group.axes)) n += group.count; }
      }
    }
    perPattern[pattern] = {purpose, assemblable: n, layoutAxes: {shells: L.shells.length, widths: L.widths.length, densities: L.densities.length}};
    attemptedByPattern[pattern] = tried;
    assemblableByPattern[pattern] = n;
    assemblable += n; attempted += tried;
    const suppliedPlan = verifiedSamplePlanByPattern?.[pattern];
    const generated = suppliedPlan ? null : buildAllPairsCoveringSample(feasibleMaterialRows);
    const sample = suppliedPlan ?? {
      originalMaterialCombinations,
      feasibleMaterialCombinations: generated.candidateCount,
      sampledMaterialCombinations: generated.rows.length,
      coveredAllowedPairs: generated.pairCount,
      rows: generated.rows,
    };
    if (sample.originalMaterialCombinations !== originalMaterialCombinations) throw new Error(`verified sample plan differs from exhaustive attempt count for ${pattern}`);
    verifiedSamplingByPattern[pattern] = {...sample, layoutCombinations: 0};
  }

  // ---- 검증된 조합: 실제 조립 ----
  const outputs = new Set(), verifiedColor = {light: new Set(), dark: new Set()}, verifiedFaces = new Set(), verifiedFamilies = new Set(), verifiedPurposeFamilies = new Set(), failures = {};
  let verified = 0, verifyAttempted = 0;
  const preparedPages = new Map();
  const run = (request, ctxLabel) => {
    verifyAttempted++;
    const r = assembleVerifiedPage(request, env, preparedPages);
    if (!r.ok) { const code = r.diagnostics.find(d => d.severity === 'error')?.code ?? 'UNKNOWN'; failures[code] = (failures[code] ?? 0) + 1; return null; }
    const c = r.candidates[0];
    if (!c.quality.ok) { failures[`QUALITY:${ctxLabel}`] = (failures[`QUALITY:${ctxLabel}`] ?? 0) + 1; return null; }
    verified++;
    outputs.add(c.fingerprint.output); verifiedColor[request.mode ?? 'light'].add(c.fingerprint.color); verifiedFaces.add(c.fingerprint.face);
    for (const f of Object.values(c.selection.families)) verifiedFamilies.add(f);
    for (const p of c.value.blueprint.materials?.purposes ?? []) verifiedPurposeFamilies.add(p.id);
    return r;
  };
  const verifiedPerPattern = {};
  let layoutAttemptedByPattern = {};
  const shardIndex = verifiedShard?.index ?? 0, shardCount = verifiedShard?.count ?? 1;
  for (const {pattern, purpose, content, components, usesFamily} of patternsOf(only)) {
    const L = layoutAxes(pattern), ctx = L.pageType;
    let vp = 0;
    const before = verified;
    const sampleRows = verifiedSamplingByPattern[pattern].rows;
    for (let index = 0; index < sampleRows.length; index++) {
      if (index % shardCount !== shardIndex) continue;
      const row = sampleRows[index];
      run({purpose, pattern, mode: row.mode, palette: row.palette, subtokenSet: row.subtokenSet, typeSystem: row.typeSystem, ...(row.family ? {families: [row.family]} : {}), candidates: 1, components, content}, 'materials');
    }
    // 레이아웃 축: 1순위 재료 조합으로 셸·폭·밀도를 펼친다
    if (shardIndex === 0) {
      const top = assemblePage({purpose, pattern, components, content, candidates: 1}, env);
      if (top.ok) for (const shell of L.shells) for (const width of L.widths) for (const density of L.densities) {
        layoutAttemptedByPattern[pattern] = (layoutAttemptedByPattern[pattern] ?? 0) + 1;
        run({purpose, pattern, shell, width, density, ...selectionRequest(top.candidates[0].selection), candidates: 1, components, content}, 'layout');
      }
    }
    verifiedSamplingByPattern[pattern].layoutCombinations = layoutAttemptedByPattern[pattern] ?? 0;
    delete verifiedSamplingByPattern[pattern].rows;
    vp = verified - before;
    verifiedPerPattern[pattern] = vp;
  }
  for (const k of Object.keys(perPattern)) perPattern[k].verified = verifiedPerPattern[k] ?? 0;

  // ---- 스타일 재료: 재료마다 그것을 명시한 요청이 실제로 조립·검증되어 출력에 쓰이는가(light로 안 되면 dark로) ----
  const styleKinds = ['surface', 'motion', 'background', 'media'], STATUS_LAYOUTS = ['banner', 'toast', 'block'];
  const styleStats = Object.fromEntries([...styleKinds, 'state-pattern'].map(k => [k, {registered: list(k).length, attempted: 0, verified: 0, usedInOutput: 0, rejectedCases: []}]));
  const styleOutputs = new Set();
  const usedIn = (kind, m, r) => (kind === 'state-pattern' ? r.value.html.includes(`data-pattern="${m.id.split(':')[1]}"`) : r.value.html.includes(`data-${{surface: 'surface', motion: 'motion', background: 'bg', media: 'media'}[kind]}="${m.id.split(':')[1]}"`));
  for (const {pattern, purpose, content, components} of (shardIndex === 0 ? patternsOf(only) : [])) {
    const ctx = layoutAxes(pattern).pageType, open = m => m.contexts.includes('any') || m.contexts.includes(ctx);
    const top = assemblePage({purpose, pattern, components, content, candidates: 1}, env);
    if (!top.ok) continue;
    const fixed = {purpose, pattern, ...selectionRequest(top.candidates[0].selection), candidates: 1, components};
    const tryOne = (kind, m, request, extraContent = {}) => {
      styleStats[kind].attempted++;
      const rejectionDetails = new Map();
      for (const mode of MODES) {
        const r = assemblePage({...fixed, mode, ...request, content: {...content, ...extraContent}}, env);
        if (!r.ok || !r.candidates[0].quality.ok) {
          const diagnostics = r.ok ? (r.candidates[0].quality.errors ?? []) : r.diagnostics.filter(d => d.severity === 'error');
          for (const d of diagnostics) {
            const code = d.message.match(/\bX\d{2}\b/)?.[0] ?? d.code;
            rejectionDetails.set(code, d.message);
          }
          continue;
        }
        styleStats[kind].verified++; styleOutputs.add(r.candidates[0].fingerprint.output);
        if (usedIn(kind, m, r)) styleStats[kind].usedInOutput++;
        return;
      }
      if (rejectionDetails.size) {
        const [code, reason] = [...rejectionDetails.entries()].sort(([a], [b]) => a.localeCompare(b))[0];
        styleStats[kind].rejectedCases.push({pattern, material: m.id, code, reason});
      }
    };
    for (const kind of styleKinds) for (const m of list(kind).filter(open)) tryOne(kind, m, {[kind]: m.id});
    for (const m of list('state-pattern').filter(open)) {
      if (STATUS_LAYOUTS.includes(m.layout)) tryOne('state-pattern', m, {states: {[m.state]: m.id}}, {status: {state: m.state}});
      else if (purpose === 'work-dashboard' && m.state !== 'success') tryOne('state-pattern', m, {states: {[m.state]: m.id}}, {table: {...content.table, rows: m.state === 'empty' ? [] : content.table.rows, state: m.state}});
    }
  }
  for (const stats of Object.values(styleStats)) stats.rejectedCases.sort((a, b) => a.pattern.localeCompare(b.pattern) || a.material.localeCompare(b.material));

  const registered = {palette: palettes.length, subtokenSet: sets.length, typeSystem: types.length, baseComponent: list('base-component').length, family: families.length, purposeFamily: purposeFamilies.length, styleContext: contexts.length, axisValue: list('axis-value').length};
  const result = {
    contractVersion: PLATFORM_CONTRACT_VERSION, registered,
    assemblable: {attempted, assemblable, perPattern: sortObj(perPattern), note: '(패턴 × 셸 × 폭 × 밀도 × 모드) × (팔레트 × 세트 × 타이포 × 시각 패밀리) 중 관계·색·서체 평가를 통과한 수. 렌더하지 않고 계산한다'},
    verified: {
      attempted: verifyAttempted, verified, distinctOutputs: outputs.size, failures: sortObj(failures),
      sampling: {
        strategy: 'deterministic-greedy-all-pairs', factors: VERIFIED_FACTORS,
        byPattern: Object.fromEntries(Object.entries(verifiedSamplingByPattern).map(([pattern, info]) => [pattern, {
          originalMaterialCombinations: info.originalMaterialCombinations,
          feasibleMaterialCombinations: info.feasibleMaterialCombinations,
          sampledMaterialCombinations: info.sampledMaterialCombinations,
          coveredAllowedPairs: info.coveredAllowedPairs,
          layoutCombinations: info.layoutCombinations,
        }])),
        note: '허용 쌍은 색 결합과 전체 관계 평가를 통과한 material tuple에서 산출한다. 표본 전체를 실제 조립·품질 검사한다. 레이아웃 축 조립은 전수 유지한다.',
      },
      note: '실제 assemblePage로 결정론적 all-pairs 표본과 레이아웃 축 조합을 조립해 품질 검사한 요청 수',
    },
    distinct: {
      colorTokenSets: {light: colorSets.light.size, dark: colorSets.dark.size}, facePairs: facePairs.size, families: families.length,
      styleMaterials: {...styleStats, distinctOutputs: styleOutputs.size},
      purposeFamilies: {verified: verifiedPurposeFamilies.size, ids: [...verifiedPurposeFamilies].sort()},
      verifiedColorTokenSets: {light: verifiedColor.light.size, dark: verifiedColor.dark.size}, verifiedFacePairs: verifiedFaces.size, verifiedFamilies: verifiedFamilies.size,
      note: 'families/verifiedFamilies는 시각 패밀리 수다. purposeFamilies.verified/ids는 품질 검증을 통과한 대표 페이지 Blueprint의 materials.purposes에서 센 고유 목적 패밀리이며 등록 수와 다르다.',
    },
    colorGateFailures: sortObj(colorFailures),
  };
  if (includeMergeDetails) result.__mergeDetails = {
    attemptedByPattern, assemblableByPattern, samplingByPattern: verifiedSamplingByPattern,
    outputs: [...outputs], lightColors: [...verifiedColor.light], darkColors: [...verifiedColor.dark], faces: [...verifiedFaces], families: [...verifiedFamilies], purposes: [...verifiedPurposeFamilies], styleOutputs: [...styleOutputs],
  };
  return result;
}
const selectionRequest = sel => ({palette: sel.palette, subtokenSet: sel.subtokenSet, typeSystem: sel.typeSystem, families: Object.values(sel.families)});
