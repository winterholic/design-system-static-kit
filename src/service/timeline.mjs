import {guard,ok,fail,isPlain,badRequest} from './envelope.mjs';
import {normalizeTimeline} from '../platform/families/timeline-model.mjs';
import {assembleTimeline as assemble} from '../platform/families/timeline-adapter.mjs';
import {TIMELINE_PRESETS,timelinePresetInput} from '../platform/families/timeline-presets.mjs';
export {TIMELINE_PRESETS};
/** @param {unknown} request */
export function assembleTimeline(request){
 return guard(()=>{
  const reject=(path,message)=>fail([badRequest(path,message,'{preset,mode} 또는 {version:1,mode,input}을 사용하세요.')]);
  if(!isPlain(request))return reject('$args','시간축 요청은 객체여야 합니다.');
  const q=request;if(!['light','dark'].includes(q.mode))return reject('$args.mode','light 또는 dark만 허용합니다.');
  let input;
  if(Object.keys(q).length===2&&Object.hasOwn(q,'preset')&&Object.hasOwn(q,'mode')){
   input=timelinePresetInput(q.preset);if(!input)return reject('$args.preset','등록된 시간축 견본이 아닙니다.');
  }else if(Object.keys(q).length===3&&q.version===1&&Object.hasOwn(q,'input')&&Object.hasOwn(q,'mode'))input=q.input;
  else return reject('$args','지원하지 않는 시간축 계약입니다.');
  try{normalizeTimeline(input);}catch(e){return reject('$args.input',String(e?.message??'유효하지 않은 기록').slice(0,200));}
  const r=assemble(input,{mode:q.mode});return r.ok?ok(r.value):r;
 });
}
