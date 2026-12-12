import {guard,ok,fail,isPlain,badRequest} from './envelope.mjs';
import {normalizeExpression} from '../platform/families/expression-model.mjs';
import {assembleExpression} from '../platform/families/expression-adapter.mjs';
import {EXPRESSION_PRESETS,expressionPresetInput} from '../platform/families/expression-presets.mjs';
export {EXPRESSION_PRESETS};
export function assembleExpressionWorkspace(request){
 return guard(()=>{
  const reject=(path,message)=>fail([badRequest(path,message)]);
  if(!isPlain(request)||!['light','dark'].includes(request.mode))return reject('$args','Invalid expression request');
  let input;
  if(Object.keys(request).length===2&&Object.hasOwn(request,'preset')&&Object.hasOwn(request,'mode')){input=expressionPresetInput(request.preset);if(!input)return reject('$args.preset','Unknown preset');}
  else if(Object.keys(request).length===4&&request.version===1&&request.kind==='expression'&&Object.hasOwn(request,'input')&&Object.hasOwn(request,'mode'))input=request.input;
  else return reject('$args','Invalid expression envelope');
  try{normalizeExpression(input);}catch(e){return reject('$args.input',String(e.message).slice(0,200));}
  const r=assembleExpression(input,{mode:request.mode});return r.ok?ok(r.value):r;
 });
}
