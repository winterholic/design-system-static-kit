import 'server-only';
import {assembleExternalStudy} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
import {createWorkspaceResultCache} from './workspace-result-cache.mjs';
type Value={standalone:string;envelope:unknown;manifest:unknown;externalStudy:{status:string;noticeText:string;provenance:unknown}};
const cache=createWorkspaceResultCache();
export function externalStudyFor(preset:string,mode:string):Envelope<Value>{
 const key=JSON.stringify([preset,mode]),hit=cache.get(key) as Envelope<Value>|undefined;if(hit)return hit;
 recordCompile('assembleDesign');
 const result=assembleExternalStudy({version:1,preset,mode}) as Envelope<Value>;
 if(result.ok)cache.set(key,result);return result;
}
