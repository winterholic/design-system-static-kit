import {readExternalStudy,readStudyEdit} from '@/features/platform/external-study-state.mjs';
import {externalStudyFor,externalStudyEdited} from '@/features/platform/external-study.server';
export const dynamic='force-dynamic';
const error=(message:string,status:number)=>new Response(message,{status,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export function GET(request:Request){
 const s=readExternalStudy(new URL(request.url).searchParams,true);if(!s)return error('지원하지 않는 요청',400);
 const result=externalStudyFor(s.preset,s.mode,s.basis);if(!result.ok)return error('Core 조립 실패: '+result.errors.map(e=>e.code).join(', '),422);
 const v=result.value,html=s.part==='standalone',notice=s.part==='notice';
 const body=html?v.standalone:notice?v.externalStudy.noticeText:JSON.stringify(s.part==='envelope'?v.envelope:{manifest:v.manifest,externalStudy:v.externalStudy},null,2)+'\n';
 const filename=s.preset+(html?'.html':notice?'-NOTICE.txt':s.part==='envelope'?'-replay.json':'-manifest.json');
 return new Response(body,{headers:{'content-type':html?'text/html; charset=utf-8':notice?'text/plain; charset=utf-8':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff',...(s.download==='1'?{'content-disposition':'attachment; filename="'+filename+'"'}:{})}});
}
// Keep custom text out of query strings, access-log URLs and shared caches.
const MAX_EDIT_BYTES=32*1024;
export async function POST(request:Request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return error('JSON 요청이 필요합니다.',415);
 const length=request.headers.get('content-length');if(length!==null&&Number(length)>MAX_EDIT_BYTES)return error('입력 크기 초과',413);
 const reader=request.body?.getReader();if(!reader)return error('입력 누락',400);
 const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,body='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_EDIT_BYTES){await reader.cancel();return error('입력 크기 초과',413);}body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}catch{return error('잘못된 입력',400);}finally{reader.releaseLock();}
 let raw:unknown;try{raw=JSON.parse(body);}catch{return error('잘못된 JSON',400);}
 const args=readStudyEdit(raw);if(!args)return error('지원하지 않는 편집 요청',400);
 const result=externalStudyEdited(args);return Response.json(result,{status:result.ok?200:422,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
}
