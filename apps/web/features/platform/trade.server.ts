import 'server-only';
import {assembleTradeWorkspace} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
type TradeValue={standalone:string;envelope:{version:1;kind:string;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
// Bounded curated selections only. No raw user snapshot in URL or web cache.
const cache=new Map<string,Envelope<TradeValue>>();
export function tradeForPreset(selection:{preset:string;mode:string}):Envelope<TradeValue>{
 const key=selection.preset+':'+selection.mode;
 const hit=cache.get(key);if(hit)return hit;
 recordCompile('assembleDesign');
 const result=assembleTradeWorkspace({preset:selection.preset,mode:selection.mode}) as Envelope<TradeValue>;
 if(result.ok){if(cache.size>=18)cache.delete(cache.keys().next().value!);cache.set(key,result);}
 return result;
}
