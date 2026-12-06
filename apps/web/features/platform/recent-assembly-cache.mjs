import {LruCache} from '../../lib/api/cache.mjs';

/** Retain a few recently checked candidates separately from the active preview
 * cache. Promotion removes the speculative copy; no partial result is promoted. */
export function createRecentAssemblyCache({maxEntries = 24, maxBytes = 16 * 1024 * 1024} = {}) {
  const cache = new LruCache(maxEntries, {maxBytes});
  return {
    get: key => cache.get(key),
    record(key, result) {
      if (result?.ok === true) cache.set(key, result);
      return result;
    },
    take(key) {
      const result = cache.get(key);
      if (result !== undefined) cache.delete(key);
      return result;
    },
  };
}
