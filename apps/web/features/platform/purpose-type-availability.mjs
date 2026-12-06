import {readCQ, requestFor} from './purpose-handoff.mjs';

/** The identical single-axis patch used by the old synchronous detail probe. */
export function evaluatePurposeTypeChoices({family, registry, query, values, probe}) {
  if (typeof query !== 'string' || query.length > 64000 || !Array.isArray(values) || !values.length || values.length > 12 ||
      values.some(v => typeof v !== 'string' || !v || v.length > 128 || !registry.types.includes('type-system:' + v)) ||
      new Set(values).size !== values.length) return null;
  const params = new URLSearchParams(query);
  const search = Object.fromEntries([...new Set(params.keys())].map(key => [key, params.getAll(key)]));
  const cq = readCQ(search, family, registry);
  return values.map(value => {
    const verdict = probe(requestFor(family, {...cq, type:value}));
    return verdict.ok ? {value, ok:true} : {value, ok:false, reason:verdict.reason};
  });
}
