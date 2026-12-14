import 'server-only';
import {assembleExternalStudy} from '@winterholic/design-system-static-kit/service';
import type {Envelope} from './types';
import {recordCompile} from '@/features/perf/counter.server';
import {createWorkspaceResultCache} from './workspace-result-cache.mjs';
export type ExternalStudyValue={standalone:string;envelope:{version:1;preset:string;mode:string;content?:Record<string,string|number|string[]>};manifest:unknown;externalStudy:{status:string;noticeText:string;provenance:unknown}};
const cache=createWorkspaceResultCache();
export function externalStudyFor(preset:string,mode:string,basis?:string):Envelope<ExternalStudyValue>{
 const key=JSON.stringify([preset,mode,basis??'']),hit=cache.get(key) as Envelope<ExternalStudyValue>|undefined;if(hit)return hit;
 recordCompile('assembleDesign');
 const result=assembleExternalStudy({version:1,preset,mode,...(basis?{content:{basis}}:{})}) as Envelope<ExternalStudyValue>;
 if(result.ok)cache.set(key,result);return result;
}
// User-authored content is intentionally excluded from the shared LRU.
export function externalStudyEdited(request:{version:number;preset:string;mode:string;content:object}):Envelope<ExternalStudyValue>{
 recordCompile('assembleDesign');return assembleExternalStudy(request) as Envelope<ExternalStudyValue>;
}
