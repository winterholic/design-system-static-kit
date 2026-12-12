import 'server-only';
import {assembleExpressionWorkspace} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
type ExpressionValue={standalone:string;envelope:{version:1;kind:string;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
// Bounded curated selections only. No raw user snapshot in URL or web cache.
const cache=new Map<string,Envelope<ExpressionValue>>();
export function expressionForPreset(selection:{preset:string;mode:string}):Envelope<ExpressionValue>{
 const key=selection.preset+':'+selection.mode;
 const hit=cache.get(key);if(hit)return hit;
 recordCompile('assembleDesign');
 const result=assembleExpressionWorkspace({preset:selection.preset,mode:selection.mode}) as Envelope<ExpressionValue>;
 if(result.ok){if(cache.size>=16)cache.delete(cache.keys().next().value!);cache.set(key,result);}
 return result;
}
