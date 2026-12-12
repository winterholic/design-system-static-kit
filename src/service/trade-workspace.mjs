import {guard,ok,fail,isPlain,badRequest} from './envelope.mjs';
import {normalizeCommerce} from '../platform/families/commerce-model.mjs';
import {normalizeFulfillment} from '../platform/families/fulfillment-model.mjs';
import {normalizeMarketDepth} from '../platform/families/market-depth-model.mjs';
import {normalizeLedger} from '../platform/families/ledger-model.mjs';
import {assembleCommerce} from '../platform/families/commerce-adapter.mjs';
import {assembleFulfillment} from '../platform/families/fulfillment-adapter.mjs';
import {assembleMarketDepth} from '../platform/families/market-depth-adapter.mjs';
import {assembleLedger} from '../platform/families/ledger-adapter.mjs';
import {TRADE_PRESETS,tradePresetInput} from '../platform/families/trade-presets.mjs';
export {TRADE_PRESETS};
const adapters=new Map([['commerce',[normalizeCommerce,assembleCommerce]],['fulfillment',[normalizeFulfillment,assembleFulfillment]],['market-depth',[normalizeMarketDepth,assembleMarketDepth]],['ledger',[normalizeLedger,assembleLedger]]]);
/** @param {unknown} request */
export function assembleTradeWorkspace(request){
 return guard(()=>{
  const reject=(path,message)=>fail([badRequest(path,message,'{preset,mode} 또는 {version:1,kind,mode,input}을 사용하세요.')]);
  if(!isPlain(request))return reject('$args','상거래 작업 요청은 객체여야 합니다.');
  const q=request;if(!['light','dark'].includes(q.mode))return reject('$args.mode','light 또는 dark만 허용합니다.');
  let selection;
  if(Object.keys(q).length===2&&Object.hasOwn(q,'preset')&&Object.hasOwn(q,'mode')){
   selection=tradePresetInput(q.preset);if(!selection)return reject('$args.preset','등록된 견본이 아닙니다.');
  }else if(Object.keys(q).length===4&&q.version===1&&Object.hasOwn(q,'kind')&&Object.hasOwn(q,'mode')&&Object.hasOwn(q,'input'))selection={kind:q.kind,input:q.input};
  else return reject('$args','지원하지 않는 기록 계약입니다.');
  const pair=adapters.get(selection.kind);if(!pair)return reject('$args.kind','지원하지 않는 도메인입니다.');
  try{pair[0](selection.input);}catch(e){return reject('$args.input',String(e?.message??'유효하지 않은 기록').slice(0,200));}
  const r=pair[1](selection.input,{mode:q.mode});if(!r.ok)return r;
  return ok({...r.value,envelope:{...r.value.envelope,kind:selection.kind}});
 });
}
