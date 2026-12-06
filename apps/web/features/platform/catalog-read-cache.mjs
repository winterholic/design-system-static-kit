import {LruCache} from '../../lib/api/cache.mjs';

// Cache successful, immutable catalog reads only. Exact argument serialization
// preserves even argument ordering; no custom seed or page-content calls use this.
export function createCatalogReadCache({maxEntries = 1024, maxBytes = 24 * 1024 * 1024} = {}) {
  const cache = new LruCache(maxEntries, {maxBytes});
  return {
    read(name, arg, load) {
      const key = JSON.stringify([name, arg]);
      const hit = cache.get(key);
      if (hit !== undefined) return hit;
      const result = load();
      if (result?.ok === true) cache.set(key, result);
      return result;
    },
  };
}
