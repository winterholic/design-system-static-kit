import 'server-only';
import {compileBlueprint} from '@winterholic/design-system-static-kit/service';
import {buildDocument} from './designs.server';
import {encodeShare, shareHash} from '@/features/studio/share';
import type {Blueprint} from '@/features/studio/types';

// An explicit, named migration of one measured specimen; never modify the original
// template, its public legacy URL, or unrelated designs. No arbitrary CSS or content.
export const RESPONSIVE_CHAT_ID = 'team-chat';
export const RESPONSIVE_CHAT_MATERIALS = Object.freeze({
  palette: 'palette:static-kit',
  subtokenSet: 'subtoken-set:standard',
  typeSystem: 'type-system:mobile-app',
  renderRevision: 'responsive-1',
});
type ChatResult = {doc: Blueprint; html: string; css: string};
let cached: ChatResult | undefined;
export function renderResponsiveChat(): ChatResult {
  if (cached) return cached;
  const original = buildDocument({template: RESPONSIVE_CHAT_ID});
  if (!original.ok) throw new Error(original.errors[0]?.message ?? '팀 대화 원본을 만들지 못했습니다.');
  const doc = {...original.doc as Blueprint, catalogVersion: '2.7.0', materials: {...RESPONSIVE_CHAT_MATERIALS}};
  const result = compileBlueprint(doc, {include: ['html', 'css']}) as {ok:boolean; value?:{html:string;css:string};errors?:{message:string}[]};
  if (!result.ok || !result.value) throw new Error(result.errors?.[0]?.message ?? '반응형 채팅을 컴파일하지 못했습니다.');
  cached = {doc, html: result.value.html, css: result.value.css};
  return cached;
}
export async function responsiveChatStudioHref(doc: Blueprint): Promise<string | null> {
  // Studio receives the exact exported document, not a legacy template reset.
  // Its ordinary share import / unsaved-work confirmation remains in force.
  const shared = await encodeShare({v:1, doc, origin:null, picked:{}, modified:false});
  return shared.ok ? '/studio' + shareHash(shared.token) : null;
}
