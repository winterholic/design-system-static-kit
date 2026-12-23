/**
 * 관계 그래프(ADR 0012 §5). 재료 사이의 호환 여부·우선순위·이유·조건·금지·의존을 한곳에서 읽는다.
 *
 * 관계는 세 가지다.
 *   선언 관계(edge)  재료 기록의 relations에 적는다. {type, to, priority, reason, when?, evidence?}
 *   구조 관계(edge)  기반 의존, 패밀리 구성, CSS 토큰 소비를 읽는 탐색용 관계다.
 *   계산 관계(check) 값을 계산해야 알 수 있는 호환성. defineCheck로 정의하고 그래프에 넘긴다(예: 팔레트×서브토큰 대비 게이트)
 *
 * 개별 속성 유효성(id가 등록됐는가, 값이 계약 축 안인가)은 레지스트리·파이프라인 1~3단계가 보고,
 * 조합 유효성(함께 쓸 수 있는가)은 이 파일의 evaluate가 본다. 두 결과는 진단 코드 접두로 구분한다(P_ATTR_* / P_REL_*·P_CHECK_*).
 */
import {CLOSED_PAIRS, EDGE_TYPES} from './contract.mjs';
import {baseIdOf} from './data/base-components.mjs';
import {resolveContextFilter, normalizeDomainContext} from './domain-context.mjs';
import {pageTypeIds} from '../catalog/pagetypes.mjs';

/** 계산 관계. kinds: [종류A, 종류B]. run(a, b, ctx, registry) → {ok, reason, detail?}. 순수 함수여야 한다.
 * Optional cacheContext(ctx) must preserve every context dependency of run; default is the entire context.
 */
export function defineCheck({id, kinds, reason, run, cacheContext}) {
  if (!/^[a-z][a-z0-9-]*$/.test(id) || !Array.isArray(kinds) || kinds.length !== 2 || typeof run !== 'function' || !reason) throw new Error('defineCheck: id, kinds[2], reason, run required');
  if (cacheContext !== undefined && typeof cacheContext !== 'function') throw new Error('defineCheck: cacheContext must be a function');
  return Object.freeze({id, kinds: Object.freeze([...kinds]), reason, run, ...(cacheContext ? {cacheContext} : {})});
}

/** 조건은 모두 AND, 값 목록은 OR. 맥락에 그 키가 없으면 조건부 관계는 적용하지 않는다. */
export const edgeApplies = (edge, ctx = {}) => Object.entries(edge.when ?? {}).every(([k, values]) => {
  if (k === 'context') {
    if (ctx.context === undefined && ctx.domainContext === undefined) return false;
    if (ctx.context !== undefined && ctx.domainContext !== undefined) {
      if (values.includes(ctx.context)) return true;
      if (values.includes(ctx.domainContext)) return true;
      const normDomain = normalizeDomainContext(ctx.domainContext);
      if (normDomain && values.includes(normDomain)) return true;
      const isDomain = ctx.context.startsWith('domain:') || !pageTypeIds.includes(ctx.context);
      if (isDomain) {
        const expanded = resolveContextFilter(ctx.context, {isDomain: true});
        return values.some(v => expanded.includes(v));
      }
      return false;
    }
    if (ctx.domainContext !== undefined) {
      const expanded = resolveContextFilter(ctx.domainContext, {isDomain: true});
      return values.includes(ctx.domainContext) || values.some(v => expanded.includes(v));
    }
    const isDomain = ctx.context.startsWith('domain:') || !pageTypeIds.includes(ctx.context);
    const expanded = resolveContextFilter(ctx.context, {isDomain});
    return values.includes(ctx.context) || values.some(v => expanded.includes(v));
  }
  if (ctx[k] === undefined) return false;
  return values.includes(ctx[k]);
});

const MAX_CACHED_CHECKS = 65536;
const declared = edge => Object.hasOwn(EDGE_TYPES, edge.type);

function structuralEdges(registry, material) {
  const isBase = id => registry.get(id)?.kind === 'base-component';
  if (material.kind === 'base-component') {
    const targets = (material.dependencies ?? []).map(id =>
      typeof id === 'string' && id.startsWith('component:') ? baseIdOf(id) : id);
    return [...new Set(targets)]
      .filter(isBase)
      .map(to => ({type: 'depends-on', to, priority: 0, reason: `${material.id}의 기반 구현이 ${to}에 의존한다`}));
  }
  if (material.kind === 'family') {
    return Object.keys(material.members ?? {})
      .filter(isBase)
      .map(to => ({type: 'composes', to, priority: 0, reason: `${to}는 ${material.id}의 구성원이다`}));
  }
  return [];
}

function visibleEdges(edges, {type, ctx, includeStructural = true}) {
  return edges.filter(edge => (!type || edge.type === type) && (!ctx || edgeApplies(edge, ctx)) &&
    (includeStructural || declared(edge)));
}

export function createRelationGraph(registry, {checks = [], tokenUses = []} = {}) {
  const records = registry.list();
  const all = [
    ...records.flatMap(m => m.relations.map(e => Object.freeze({from: m.id, ...e}))),
    ...records.flatMap(m => structuralEdges(registry, m).map(e => Object.freeze({from: m.id, ...e}))),
    ...tokenUses.map(edge => Object.freeze({...edge})),
  ];
  const byFrom = new Map(), byTo = new Map(), byPair = new Map();
  const add = (map, key, edge) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(edge);
  };
  for (const e of all) {
    add(byFrom, e.from, e);
    add(byTo, e.to, e);
    const addPair = (a, b) => {
      if (!byPair.has(a)) byPair.set(a, new Map());
      add(byPair.get(a), b, e);
    };
    addPair(e.from, e.to);
    if (e.from !== e.to) addPair(e.to, e.from);
  }
  // Index only applicable checks. Unrelated material pairs must not consume
  // cache entries or serialize context in the hot score/evaluate loops.
  const checksByKind = new Map();
  const indexCheck = (a, b, entry) => {
    if (!checksByKind.has(a)) checksByKind.set(a, new Map());
    add(checksByKind.get(a), b, entry);
  };
  checks.forEach((check, index) => {
    const [a, b] = check.kinds;
    const entry = {check, index};
    indexCheck(a, b, entry);
    if (a !== b) indexCheck(b, a, entry);
  });
  const checkCache = new Map();
  const kindOf = id => registry.get(id)?.kind ?? null;
  const graph = {
    checks: () => [...checks],
    edges: () => [...all],
    /** id에서 나가는 관계. type을 주면 그 종류만. */
    from: (id, options = {}) => visibleEdges(byFrom.get(id) ?? [], options),
    /** id로 들어오는 관계. */
    to: (id, options = {}) => visibleEdges(byTo.get(id) ?? [], options),
    /** 두 재료 사이의 관계(양방향). ctx를 주면 조건이 맞는 것만. */
    between: (a, b, ctx) => visibleEdges(byPair.get(a)?.get(b) ?? [], {ctx}),

    /** 계산 관계 실행. 두 재료의 종류 쌍에 맞는 check만 돈다. [{check, a, b, ok, reason, detail}] */
    runChecks(a, b, ctx = {}) {
      const ma = registry.get(a), mb = registry.get(b);
      if (!ma || !mb) return [];
      const applicable = checksByKind.get(ma.kind)?.get(mb.kind);
      if (!applicable?.length) return [];
      return applicable.map(({check: c, index}) => {
        // Match the original declared argument order. Same-kind checks
        // remain directional; different-kind reverse queries can share.
        const [ka, kb] = c.kinds;
        const pair = ma.kind === ka && mb.kind === kb ? [ma, mb] : [mb, ma];
        const contextKey = c.cacheContext ? c.cacheContext(ctx) : ctx;
        const cacheKey = JSON.stringify([index, pair[0].id, pair[1].id, contextKey]);
        let result = checkCache.get(cacheKey);
        if (!result) {
          const r = c.run(pair[0], pair[1], ctx, registry);
          result = {check: c.id, a: pair[0].id, b: pair[1].id, ok: r.ok, reason: r.ok ? c.reason : r.reason, detail: r.detail ?? null};
          if (checkCache.size >= MAX_CACHED_CHECKS) checkCache.delete(checkCache.keys().next().value);
          checkCache.set(cacheKey, result);
        }
        return {...result, detail: result.detail === null ? null : structuredClone(result.detail)};
      });
    },

    /**
     * 후보 하나를 이미 고른 재료들에 비춰 점수 매긴다(추천용).
     * 반환: {id, score, reasons: [{from, type, priority, reason}], blocked: [{code, reason, with}]}
     */
    score(candidate, selectedIds, ctx = {}) {
      let score = 0; const reasons = [], blocked = [];
      for (const s of selectedIds) {
        for (const e of graph.between(candidate, s, ctx)) {
          if (e.type === 'prefers') { score += e.priority; reasons.push({from: e.from, to: e.to, type: e.type, priority: e.priority, reason: e.reason}); }
          if (e.type === 'avoids') { score -= e.priority; reasons.push({from: e.from, to: e.to, type: e.type, priority: -e.priority, reason: e.reason}); }
          if (e.type === 'forbids') blocked.push({code: 'P_REL_FORBIDS', with: s, reason: e.reason});
        }
        for (const r of graph.runChecks(candidate, s, ctx)) if (!r.ok) blocked.push({code: 'P_CHECK_' + r.check.toUpperCase().replace(/-/g, '_'), with: s, reason: r.reason});
      }
      return {id: candidate, score, reasons, blocked};
    },

    /**
     * 고른 재료 묶음 전체의 조합 유효성. ids: 재료 id 목록.
     * 반환: {ok, violations: [{code, from, to, reason}], applied: [edge], checks: [check 결과]}
     */
    evaluate(ids, ctx = {}) {
      const unique = new Set(ids), set = [...unique].sort(), violations = [], applied = [], results = [];
      const kinds = new Map(set.map(id => [id, kindOf(id)]));
      for (const id of set) for (const e of graph.from(id, {type: 'requires', ctx})) {
        applied.push(e);
        if (!unique.has(e.to)) violations.push({code: 'P_REL_REQUIRES', from: id, to: e.to, reason: e.reason});
      }
      for (let i = 0; i < set.length; i++) for (let j = i + 1; j < set.length; j++) {
        const [a, b] = [set[i], set[j]];
        const edges = graph.between(a, b, ctx);
        applied.push(...edges.filter(e => e.type !== 'requires' && declared(e)));
        for (const e of edges) if (e.type === 'forbids') violations.push({code: 'P_REL_FORBIDS', from: e.from, to: e.to, reason: e.reason});
        const rs = graph.runChecks(a, b, ctx);
        results.push(...rs);
        for (const r of rs) if (!r.ok) violations.push({code: 'P_CHECK_' + r.check.toUpperCase().replace(/-/g, '_'), from: r.a, to: r.b, reason: r.reason});
        const ka = kinds.get(a), kb = kinds.get(b);
        const closed = CLOSED_PAIRS.some(([x, y]) => (ka === x && kb === y) || (ka === y && kb === x));
        if (closed && !edges.some(e => e.type === 'compatible') && !rs.some(r => r.ok)) violations.push({code: 'P_REL_CLOSED', from: a, to: b, reason: `${ka}·${kb} 쌍은 호환 관계(선언 또는 계산)가 있어야 함께 쓴다`});
      }
      return {ok: violations.length === 0, violations, applied, checks: results};
    },
  };
  return graph;
}
