import {LruCache} from '../../lib/api/cache.mjs';

/** Keep exact component decisions separately from the much larger rendered payloads. */
export function createComponentVerdictCache({maxEntries = 2048, maxBytes = 2 * 1024 * 1024} = {}) {
  const cache = new LruCache(maxEntries, {maxBytes});
  const record = (key, envelope) => {
    const verdict = envelope.ok ? {ok: true} : {ok: false, reason: envelope.errors.map(error => error.message).join(' ')};
    // Missing service is a deployment failure, not a deterministic compatibility rejection.
    if (envelope.ok || !envelope.errors.some(error => error.code === 'SERVICE_MISSING' || error.code === 'INTERNAL_ERROR')) cache.set(key, verdict);
    return verdict;
  };
  return {
    record,
    probe(key, lookupFull, assemble) {
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      return record(key, lookupFull() ?? assemble());
    },
  };
}
