import {readJsonBody,jsonResponse,errorResponse} from '@/lib/api/http.mjs';
import {clientKey,takeRate} from '@/lib/api/ratelimit.mjs';
import {COST} from '@/lib/api/limits.mjs';
import {editChartSpecimen,MAX_CHART_EDIT_BYTES} from '@/features/platform/chart-studio.mjs';
export const dynamic='force-dynamic';
export const maxDuration=30;
export async function POST(request:Request){
 try{
  const rate=takeRate(clientKey(request),COST.assemble);
  if(!rate.ok)return errorResponse('RATE_LIMITED','$','호출 제한을 넘었습니다.',{'retry-after':String(rate.retryAfterSeconds)});
  const body=await readJsonBody(request,MAX_CHART_EDIT_BYTES);
  if('response' in body)return body.response;
  const result=editChartSpecimen(body.value);
  return jsonResponse(result,result.ok?200:422,{'cache-control':'private, no-store'});
 }catch{return errorResponse('INTERNAL','$','차트 데이터 조립을 처리하지 못했습니다.');}
}
