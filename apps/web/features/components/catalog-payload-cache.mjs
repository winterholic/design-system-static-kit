/** Small, mount/session-local cache of successfully parsed static catalog data.
 * Aborted or failed requests are never retained. A short TTL limits stale data
 * after a deploy without duplicating HTTP cache policy or retaining promises. */
export function createCatalogPayloadCache({maxEntries=12, ttlMs=60000, now=()=>Date.now()}={}) {
  const entries=new Map();
  return {
    async read(url, load, signal) {
      if(signal?.aborted) throw new DOMException('Aborted','AbortError');
      const hit=entries.get(url);
      if(hit && now()-hit.at<ttlMs) {
        entries.delete(url);entries.set(url,hit);
        return hit.data;
      }
      entries.delete(url);
      const data=await load();
      if(signal?.aborted) throw new DOMException('Aborted','AbortError');
      entries.set(url,{at:now(),data});
      while(entries.size>maxEntries) entries.delete(entries.keys().next().value);
      return data;
    },
  };
}
