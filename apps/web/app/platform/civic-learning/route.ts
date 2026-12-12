import {civicLearningSelection} from '@/features/platform/civic-learning-selection.mjs';
import {civicLearningForPreset} from '@/features/platform/civic-learning.server';
export const dynamic='force-dynamic';
const error=(message:string,status:number)=>new Response(message,{status,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export function GET(request:Request){
 const q=new URL(request.url).searchParams;
 if([...q.keys()].some(k=>!['preset','mode','part','download'].includes(k))||['preset','mode','part','download'].some(k=>q.getAll(k).length>1))return error('지원하지 않는 견본 요청',400);
 const selection=civicLearningSelection(q),part=q.get('part')??'standalone';
 if(!selection||!['standalone','envelope','base-blueprint'].includes(part)||q.has('download')&&q.get('download')!=='1')return error('지원하지 않는 견본 또는 출력',400);
 const result=civicLearningForPreset(selection);
 if(!result.ok)return error('Core 조립 실패: '+result.errors.map(e=>e.code).join(', '),422);
 const html=part==='standalone',value=result.value;
 const body=html?value.standalone:JSON.stringify(part==='envelope'?value.envelope:value.baseBlueprint,null,2)+'\n';
 const filename=html?'civic-learning-workspace.html':part==='envelope'?'civic-learning-snapshot.json':'base-blueprint.json';
 return new Response(body,{headers:{'content-type':html?'text/html; charset=utf-8':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff',...(q.get('download')==='1'?{'content-disposition':'attachment; filename="'+filename+'"'}:{})}});
}
