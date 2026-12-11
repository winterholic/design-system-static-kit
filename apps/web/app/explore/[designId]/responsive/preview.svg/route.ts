import {renderResponsiveChat, RESPONSIVE_CHAT_ID, RESPONSIVE_CHAT_PREVIEW_TITLE} from '@/features/explore/responsive-chat.server';
import {toPreviewSvg} from '@/lib/api/preview-svg.mjs';
export const dynamic='force-static';
export const dynamicParams=false;
export function generateStaticParams(){return [{designId:RESPONSIVE_CHAT_ID}];}
export async function GET(_req:Request,{params}:{params:Promise<{designId:string}>}){
  if((await params).designId!==RESPONSIVE_CHAT_ID)return new Response('디자인을 찾을 수 없습니다.',{status:404});
  return new Response(toPreviewSvg(renderResponsiveChat().html,{width:1280,height:800,title:RESPONSIVE_CHAT_PREVIEW_TITLE}),{headers:{'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=0, must-revalidate','x-content-type-options':'nosniff'}});
}
