import 'server-only';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
import {createWorkspaceCompileCache} from './workspace-compile-cache.mjs';
type Value={standalone:string;envelope:unknown;request?:unknown;panels?:unknown;meta?:unknown;baseBlueprint?:unknown;boundary?:string};
const cache=createWorkspaceCompileCache({onCompile:()=>recordCompile('assembleDesign')});
export function specimenFor(id:string,mode:string,version=1){return cache.specimen(id,mode,version) as Envelope<Value>;}
export function boardFor(mode:string,layout:string,items:string[],version=1){return cache.board(mode,layout,items,version) as Envelope<Value>;}
export function specialistFor(group:string,selection:{preset:string;mode:string}){return cache.specialist(group,selection.preset,selection.mode);}
