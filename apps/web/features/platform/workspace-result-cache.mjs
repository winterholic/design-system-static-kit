// Byte-weighted LRU for successful workspace responses. Weight is serialized UTF-8,
// not a promise about V8 heap use. The response itself is never modified.
export function createWorkspaceResultCache({maxEntries=24,maxBytes=8*1024*1024}={}){
 if(!Number.isInteger(maxEntries)||maxEntries<1||!Number.isInteger(maxBytes)||maxBytes<1)throw new RangeError('Invalid cache budget');
 const entries=new Map();let bytes=0;
 function remove(key){const e=entries.get(key);if(!e)return;bytes-=e.weight;entries.delete(key);}
 return {
  get(key){const e=entries.get(key);if(!e)return undefined;entries.delete(key);entries.set(key,e);return e.value;},
  set(key,value){if(!value?.ok)return false;const weight=Buffer.byteLength(JSON.stringify(value),'utf8');remove(key);if(weight>maxBytes)return false;
   while(entries.size>=maxEntries||bytes+weight>maxBytes)remove(entries.keys().next().value);
   entries.set(key,{value,weight});bytes+=weight;return true;},
  stats(){return {entries:entries.size,bytes};}
 };
}
