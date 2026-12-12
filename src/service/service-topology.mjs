import {guard,ok,fail,isPlain,badRequest} from './envelope.mjs';
import {normalizeServiceTopology} from '../platform/families/service-topology-model.mjs';
import {assembleServiceTopology as assemble} from '../platform/families/service-topology-adapter.mjs';
import {TOPOLOGY_PRESETS,topologyPresetInput} from '../platform/families/service-topology-presets.mjs';
export {TOPOLOGY_PRESETS};
/** @param {unknown} request */
export function assembleServiceTopology(request){
 return guard(()=>{
  const reject=(path,message)=>fail([badRequest(path,message,'{preset,mode} 또는 {version:1,mode,input}을 사용하세요.')]);
  if(!isPlain(request))return reject('$args','토폴로지 요청은 객체여야 합니다.');
  const q=request;if(!['light','dark'].includes(q.mode))return reject('$args.mode','light 또는 dark만 허용합니다.');
  let input;
  if(Object.keys(q).length===2&&Object.hasOwn(q,'preset')&&Object.hasOwn(q,'mode')){
   input=topologyPresetInput(q.preset);if(!input)return reject('$args.preset','등록된 토폴로지 견본이 아닙니다.');
  }else if(Object.keys(q).length===3&&q.version===1&&Object.hasOwn(q,'input')&&Object.hasOwn(q,'mode'))input=q.input;
  else return reject('$args','지원하지 않는 토폴로지 계약입니다.');
  try{normalizeServiceTopology(input);}catch(e){return reject('$args.input',String(e?.message??'유효하지 않은 기록').slice(0,200));}
  const r=assemble(input,{mode:q.mode});return r.ok?ok(r.value):r;
 });
}
