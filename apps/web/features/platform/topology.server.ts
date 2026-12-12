import 'server-only';
import {assembleServiceTopology} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
type TopologyValue={standalone:string;envelope:{version:1;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
// Bounded curated selections only. No raw user snapshot in URL or web cache.
const cache=new Map<string,Envelope<TopologyValue>>();
export function topologyForPreset(selection:{preset:string;mode:string}):Envelope<TopologyValue>{
 const key=selection.preset+':'+selection.mode;
 const hit=cache.get(key);if(hit)return hit;
 recordCompile('assembleDesign');
 const result=assembleServiceTopology({preset:selection.preset,mode:selection.mode}) as Envelope<TopologyValue>;
 if(result.ok){if(cache.size>=4)cache.delete(cache.keys().next().value!);cache.set(key,result);}
 return result;
}
