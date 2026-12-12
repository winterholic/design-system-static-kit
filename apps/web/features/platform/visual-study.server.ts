import 'server-only';
import {assembleVisualStudy} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
type VisualStudyValue={standalone:string;envelope:{version:1;visual:string;mode:'light'|'dark'};status:string;layout:string;comparison:{id:string;values:number;categories:string[];meetsFloor:boolean}[]};
const cache=new Map<string,Envelope<VisualStudyValue>>();
export function visualStudyFor(visual:string,mode:string):Envelope<VisualStudyValue>{
 const key=visual+':'+mode,hit=cache.get(key);if(hit)return hit;
 recordCompile('assembleDesign');
 const r=assembleVisualStudy({version:1,visual,mode}) as Envelope<VisualStudyValue>;
 if(r.ok){if(cache.size>=34)cache.delete(cache.keys().next().value!);cache.set(key,r);}
 return r;
}
