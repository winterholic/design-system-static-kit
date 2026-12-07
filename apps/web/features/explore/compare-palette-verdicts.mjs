// Compact, deployment-local evidence for the exact unfiltered default palette requests.
export const EXPLORE_PALETTE_SCHEMA = 'explore-palette-verdicts/1';
export const DEFAULT_COMPARE_PURPOSE = 'saas-landing';

/** A transient/internal failure is never reusable compatibility evidence. */
export function compactCompareVerdict(result) {
  if(result?.ok===true) return result.value?.candidates?.length ? {ok:true} : null;
  if(result?.ok!==false||!Array.isArray(result.errors)||!result.errors.length||
    result.errors.some(error=>!error||typeof error.code!=='string'||!error.code||typeof error.message!=='string'||!error.message||['INTERNAL','SERVICE_MISSING'].includes(error.code)))return null;
  return {ok:false,reason:result.errors.map(error=>error.message).join(' ')};
}

/** Validate version and exact shape; never coerce absent/invalid evidence into success. */
export function verifiedCompareVerdicts(index,{engineVersion,catalogVersion}) {
  if(index?.schemaVersion!==EXPLORE_PALETTE_SCHEMA||index.engineVersion!==engineVersion||
    index.catalogVersion!==catalogVersion||!index.verdicts||typeof index.verdicts!=='object'||Array.isArray(index.verdicts))return null;
  const entries=Object.entries(index.verdicts);
  if(!entries.length||entries.some(([key,value])=>!/^[a-f0-9]{32}$/.test(key)||
    !(value?.ok===true||value?.ok===false&&typeof value.reason==='string'&&value.reason.length>0)))return null;
  return new Map(entries);
}
