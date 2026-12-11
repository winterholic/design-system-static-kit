import type {Design} from './designs.server';
import {Thumb} from './Thumb';
import {designTarget} from './previews.server';
import {isResponsiveChat, RESPONSIVE_CHAT_PREVIEW, RESPONSIVE_CHAT_PREVIEW_TITLE} from './responsive-chat.server';

export function ExhibitionThumb({design,title}:{design:Design;title:string}){
  if(isResponsiveChat(design))return <Thumb src="/explore/team-chat/responsive/render" title={RESPONSIVE_CHAT_PREVIEW_TITLE} staticPreviewSrc={RESPONSIVE_CHAT_PREVIEW}/>;
  return <Thumb src={`/explore/${design.id}/render`} preview={designTarget(design)} title={title}/>;
}
