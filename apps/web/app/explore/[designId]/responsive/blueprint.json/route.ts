import {renderResponsiveChat, RESPONSIVE_CHAT_ID} from '@/features/explore/responsive-chat.server';
export const dynamic='force-static';
export const dynamicParams=false;
export function generateStaticParams(){return [{designId:RESPONSIVE_CHAT_ID}];}
export async function GET(_req:Request,{params}:{params:Promise<{designId:string}>}){
  if((await params).designId!==RESPONSIVE_CHAT_ID)return new Response('디자인을 찾을 수 없습니다.',{status:404});
  return new Response(JSON.stringify(renderResponsiveChat().doc,null,2)+'\n',{headers:{'content-type':'application/json; charset=utf-8'}});
}
