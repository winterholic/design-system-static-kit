import {specimenFor} from '@/features/platform/workspace-library.server';
export const dynamic='force-dynamic';
const error=(message:string,status:number)=>new Response(message,{status,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export function GET(request:Request){
 const q=new URL(request.url).searchParams,part=q.get('part')??'standalone',mode=q.get('mode')??'light',version=q.get('version')??'1';
 if(!['1','2'].includes(version)||!['standalone','envelope','manifest'].includes(part)||!['light','dark'].includes(mode)||q.has('download')&&q.get('download')!=='1')return error('지원하지 않는 출력',400);
 if([...q.keys()].some(k=>!['id','mode','part','download','version'].includes(k))||['id','mode','part','download','version'].some(k=>q.getAll(k).length>1))return error('잘못된 요청',400);
 const r=specimenFor(q.get('id')??'',mode,Number(version));
 if(!r.ok)return error('Core 조립 실패: '+r.errors.map(e=>e.code).join(', '),r.errors.some(e=>e.code==='BAD_REQUEST')?400:422);
 const v=r.value,html=part==='standalone',body=html?v.standalone:JSON.stringify(part==='envelope'?v.request:{meta:v.meta,canonicalEnvelope:v.envelope,baseBlueprint:v.baseBlueprint,...(version==='2'?{request:v.request}:{})},null,2)+'\n';
 const filename=html?'workspace.html':part==='envelope'?'workspace-replay.json':'workspace-manifest.json';
 return new Response(body,{headers:{'content-type':html?'text/html; charset=utf-8':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff',...(q.get('download')==='1'?{'content-disposition':'attachment; filename="'+filename+'"'}:{})}});
}
