import 'server-only';
import {assembleSpatial} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
type SpatialValue={standalone:string;envelope:{version:1;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
// Bounded curated selections only. No raw user snapshot in URL or web cache.
const cache=new Map<string,Envelope<SpatialValue>>();
export function spatialForPreset(selection:{preset:string;mode:string}):Envelope<SpatialValue>{
 const key=selection.preset+':'+selection.mode;
 const hit=cache.get(key);if(hit)return hit;
 recordCompile('assembleDesign');
 const result=assembleSpatial({preset:selection.preset,mode:selection.mode}) as Envelope<SpatialValue>;
 if(result.ok){if(cache.size>=8)cache.delete(cache.keys().next().value!);cache.set(key,result);}
 return result;
}
