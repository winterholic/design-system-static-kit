import 'server-only';
import {assembleWorkspaceSpecimen,assembleWorkspaceBoard} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
type Value={standalone:string;envelope:unknown;request?:unknown;panels?:unknown;meta?:unknown;baseBlueprint?:unknown;boundary?:string};
import {createWorkspaceResultCache} from './workspace-result-cache.mjs';
const cache=createWorkspaceResultCache();
function cached(key:string,build:()=>Envelope<Value>):Envelope<Value>{const hit=cache.get(key) as Envelope<Value>|undefined;if(hit)return hit;recordCompile('assembleDesign');const r=build();if(r.ok)cache.set(key,r);return r;}
export function specimenFor(id:string,mode:string,version=1){return cached(JSON.stringify(['specimen',id,mode,version]),()=>assembleWorkspaceSpecimen({version,id,mode}) as Envelope<Value>);}
export function boardFor(mode:string,layout:string,items:string[],version=1){return cached(JSON.stringify(['board',mode,layout,items,version]),()=>assembleWorkspaceBoard({version,mode,layout,items}) as Envelope<Value>);}
