import {LruCache} from './cache.mjs';

// Only derived SVG strings, keyed by the full versioned request, candidate and size.
// The route still validates/assembles first, and keeps all HTTP responses private.
export function createSvgResponseCache({maxEntries = 128, maxBytes = 16 * 1024 * 1024} = {}) {
  const cache = new LruCache(maxEntries, {maxBytes});
  return {
    render(key, generate) {
      const hit = cache.get(key);
      if (hit !== undefined) return hit;
      const svg = generate();
      cache.set(key, svg);
      return svg;
    },
  };
}
