/** Mount-local cache of successfully parsed static catalog data.
 * Bound entries AND serialized-size estimate, not actual JS heap overhead.
 * No retained failures, promises, aborted responses or oversize payloads.
 * Expired entries are removed on access to any URL. */
export function createCatalogPayloadCache({maxEntries=12,maxBytes=2*1024*1024,ttlMs=60000,now=()=>Date.now()}={}) {
  const entries=new Map();
  let bytes=0;
  const remove=key=>{
    const entry=entries.get(key);
    if(entry){bytes-=entry.bytes;entries.delete(key);}
  };
  return {
    async read(url, load, signal) {
      if(signal?.aborted) throw new DOMException('Aborted','AbortError');
      const time=now();
      for(const [key,entry] of entries)if(time-entry.at>=ttlMs)remove(key);
      const hit=entries.get(url);
      if(hit){
        entries.delete(url);entries.set(url,hit);
        return hit.data;
      }
      const data=await load();
      if(signal?.aborted) throw new DOMException('Aborted','AbortError');
      // Static JSON is serializable. UTF-16 length is a conservative estimate
      // of string representation, not the actual size of the parsed graph.
      let size;
      try{size=2*((JSON.stringify(data)?.length??0)+url.length);}catch{return data;}
      if(size>maxBytes||maxEntries<1)return data;
      remove(url);
      entries.set(url,{at:now(),data,bytes:size});
      bytes+=size;
      while(entries.size>maxEntries||bytes>maxBytes)remove(entries.keys().next().value);
      return data;
    },
  };
}
