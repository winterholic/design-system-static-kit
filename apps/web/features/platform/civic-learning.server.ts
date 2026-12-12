import 'server-only';
import {assembleCivicLearningWorkspace} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
type CivicLearningValue={standalone:string;envelope:{version:1;kind:string;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
// Bounded curated selections only. No raw user snapshot in URL or web cache.
const cache=new Map<string,Envelope<CivicLearningValue>>();
export function civicLearningForPreset(selection:{preset:string;mode:string}):Envelope<CivicLearningValue>{
 const key=selection.preset+':'+selection.mode;
 const hit=cache.get(key);if(hit)return hit;
 recordCompile('assembleDesign');
 const result=assembleCivicLearningWorkspace({preset:selection.preset,mode:selection.mode}) as Envelope<CivicLearningValue>;
 if(result.ok){if(cache.size>=26)cache.delete(cache.keys().next().value!);cache.set(key,result);}
 return result;
}
