import {composeLayout,MAX_LAYOUT_COMPOSITION_BYTES} from '@/features/platform/layout-composition.mjs';
import {readJsonBody,jsonResponse,errorResponse} from '@/lib/api/http.mjs';
import {clientKey,takeRate} from '@/lib/api/ratelimit.mjs';
import {COST} from '@/lib/api/limits.mjs';
export const dynamic='force-dynamic';
export const maxDuration=30;
export async function POST(request:Request){
 const rate=takeRate(clientKey(request),COST.assemble);
 if(!rate.ok)return errorResponse('RATE_LIMITED','$','호출 제한을 넘었습니다.',{'retry-after':String(rate.retryAfterSeconds)});
 try{
  const parsed=await readJsonBody(request,MAX_LAYOUT_COMPOSITION_BYTES);
  if('response' in parsed)return parsed.response;
  const result=composeLayout(parsed.value);
  return jsonResponse(result,result.ok?200:422,{'cache-control':'private, no-store'});
 }catch{return errorResponse('INTERNAL','$','레이아웃 조립 요청을 처리하지 못했습니다.');}
}
