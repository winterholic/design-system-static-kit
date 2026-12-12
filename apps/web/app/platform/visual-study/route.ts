import {VISUAL_STUDY_PRESETS} from '@/features/platform/visual-study-selection.mjs';
import {visualStudyFor} from '@/features/platform/visual-study.server';
export const dynamic='force-dynamic';
const error=(message:string,status:number)=>new Response(message,{status,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export function GET(request:Request){
 const q=new URL(request.url).searchParams;
 if([...q.keys()].some(k=>!['visual','mode','part','download'].includes(k))||['visual','mode','part','download'].some(k=>q.getAll(k).length>1))return error('지원하지 않는 요청',400);
 const visual=q.get('visual')??'',mode=q.get('mode')??'light',part=q.get('part')??'standalone';
 if(!VISUAL_STUDY_PRESETS.some(p=>p.id===visual)||!['light','dark'].includes(mode)||!['standalone','envelope','report'].includes(part)||(q.has('download')&&q.get('download')!=='1'))return error('지원하지 않는 견본 또는 출력',400);
 const r=visualStudyFor(visual,mode);if(!r.ok)return error('Core 조립 실패: '+r.errors.map(e=>e.code).join(', '),422);
 const v=r.value,html=part==='standalone';
 const body=html?v.standalone:JSON.stringify(part==='envelope'?v.envelope:{status:v.status,layout:v.layout,comparison:v.comparison},null,2)+'\n';
 const filename=html?'visual-study.html':part==='envelope'?'visual-study.json':'visual-study-report.json';
 return new Response(body,{headers:{'content-type':html?'text/html; charset=utf-8':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff',...(q.get('download')==='1'?{'content-disposition':'attachment; filename="'+filename+'"'}:{})}});
}
