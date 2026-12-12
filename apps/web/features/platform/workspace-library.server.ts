import 'server-only';
import {assembleWorkspaceSpecimen,assembleWorkspaceBoard} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
type Value={standalone:string;envelope:unknown;request?:unknown;panels?:unknown;meta?:unknown;baseBlueprint?:unknown;boundary?:string};
const cache=new Map<string,Envelope<Value>>();
function cached(key:string,build:()=>Envelope<Value>){const hit=cache.get(key);if(hit)return hit;recordCompile('assembleDesign');const r=build();if(r.ok){if(cache.size>=24)cache.delete(cache.keys().next().value!);cache.set(key,r);}return r;}
export function specimenFor(id:string,mode:string){return cached(JSON.stringify(['specimen',id,mode]),()=>assembleWorkspaceSpecimen({version:1,id,mode}) as Envelope<Value>);}
export function boardFor(mode:string,layout:string,items:string[]){return cached(JSON.stringify(['board',mode,layout,items]),()=>assembleWorkspaceBoard({version:1,mode,layout,items}) as Envelope<Value>);}
