// Public read-only agent workspace contract. No actual model, tool or approval execution.
import {guard,ok,fail,isPlain,badRequest} from './envelope.mjs';
import {normalizeAgentRun} from '../platform/families/agent-run-evidence.mjs';
import {assembleAgentConversation} from '../platform/families/agent-conversation-adapter.mjs';
import {agentPresetInput,AGENT_RUN_PRESETS} from '../platform/families/agent-run-presets.mjs';
export {AGENT_RUN_PRESETS};
/** @param {unknown} request */
export function assembleAgentRun(request){
 return guard(()=>{
  const reject=(path,message)=>fail([badRequest(path,message,'{preset,mode} 또는 {version:1,mode,input}을 사용하세요.')]);
  if(!isPlain(request))return reject('$args','에이전트 작업 요청은 객체여야 합니다.');
  const q=request;
  if(!['light','dark'].includes(q.mode))return reject('$args.mode','허용 모드는 light 또는 dark입니다.');
  let input;
  if(Object.keys(q).length===2&&Object.hasOwn(q,'preset')&&Object.hasOwn(q,'mode')){
   input=agentPresetInput(q.preset);if(!input)return reject('$args.preset','등록된 실행 견본이 아닙니다.');
  }else if(Object.keys(q).length===3&&q.version===1&&Object.hasOwn(q,'input')&&Object.hasOwn(q,'mode')){
   input=q.input;
  }else return reject('$args','지원하지 않는 실행 작업 계약입니다.');
  try{normalizeAgentRun(input);}catch(e){return reject('$args.input',String(e?.message??'유효하지 않은 실행 기록').slice(0,200));}
  const result=assembleAgentConversation(input,{mode:q.mode});
  if(!result.ok)return result;
  return ok(result.value);
 });
}
