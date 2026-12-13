import {readExternalStudy} from '@/features/platform/external-study-state.mjs';
import {externalStudyFor} from '@/features/platform/external-study.server';
export const dynamic='force-dynamic';
const error=(message:string,status:number)=>new Response(message,{status,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export function GET(request:Request){
 const s=readExternalStudy(new URL(request.url).searchParams,true);if(!s)return error('지원하지 않는 요청',400);
 const result=externalStudyFor(s.preset,s.mode);if(!result.ok)return error('Core 조립 실패: '+result.errors.map(e=>e.code).join(', '),422);
 const v=result.value,html=s.part==='standalone',notice=s.part==='notice';
 const body=html?v.standalone:notice?v.externalStudy.noticeText:JSON.stringify(s.part==='envelope'?v.envelope:{manifest:v.manifest,externalStudy:v.externalStudy},null,2)+'\n';
 const filename=s.preset+(html?'.html':notice?'-NOTICE.txt':s.part==='envelope'?'-replay.json':'-manifest.json');
 return new Response(body,{headers:{'content-type':html?'text/html; charset=utf-8':notice?'text/plain; charset=utf-8':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff',...(s.download==='1'?{'content-disposition':'attachment; filename="'+filename+'"'}:{})}});
}
