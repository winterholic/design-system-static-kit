import 'server-only';
import {compileBlueprint, getPlatformMaterial} from '@winterholic/design-system-static-kit/service';
import {buildDocument, type Design} from './designs.server';
import {studioHref} from './id';
import {encodeShare, shareHash} from '@/features/studio/share';
import type {Blueprint} from '@/features/studio/types';

// An explicit, named migration of one measured specimen; never modify the original
// template, its public legacy URL, or unrelated designs. No arbitrary CSS or content.
export const RESPONSIVE_CHAT_ID = 'team-chat';
export const RESPONSIVE_CHAT_PATH = '/explore/team-chat/responsive';
export const RESPONSIVE_CHAT_PREVIEW = RESPONSIVE_CHAT_PATH + '/preview.svg';
export const RESPONSIVE_CHAT_PREVIEW_TITLE = '팀 대화 반응형 개정판 미리보기';
export const RESPONSIVE_CHAT_MATERIALS = Object.freeze({
  palette: 'palette:static-kit',
  subtokenSet: 'subtoken-set:standard',
  typeSystem: 'type-system:mobile-app',
  renderRevision: 'responsive-1',
});
type ChatResult = {doc: Blueprint; html: string; css: string};
let cachedDoc: Blueprint | undefined;
let cached: ChatResult | undefined;
let sharedHref: Promise<string | null> | undefined;
export function responsiveChatDocument(): Blueprint {
  if (cachedDoc) return cachedDoc;
  const original = buildDocument({template: RESPONSIVE_CHAT_ID});
  if (!original.ok) throw new Error(original.errors[0]?.message ?? '팀 대화 원본을 만들지 못했습니다.');
  cachedDoc = {...original.doc as Blueprint, catalogVersion: '2.7.0', materials: {...RESPONSIVE_CHAT_MATERIALS}};
  return cachedDoc;
}
export function renderResponsiveChat(): ChatResult {
  if (cached) return cached;
  const doc = responsiveChatDocument();
  const result = compileBlueprint(doc, {include: ['html', 'css']}) as {ok:boolean; value?:{html:string;css:string};errors?:{message:string}[]};
  if (!result.ok || !result.value) throw new Error(result.errors?.[0]?.message ?? '반응형 채팅을 컴파일하지 못했습니다.');
  cached = {doc, html: result.value.html, css: result.value.css};
  return cached;
}
export function responsiveChatStudioHref(): Promise<string | null> {
  // Studio receives the exact exported document, not a legacy template reset.
  // Its ordinary share import / unsaved-work confirmation remains in force.
  return sharedHref ??= encodeShare({v:1, doc:responsiveChatDocument(), origin:null, picked:{}, modified:false}).then(shared => shared.ok ? '/studio' + shareHash(shared.token) : null);
}

/** Curated default changes only at the public exhibition boundary.
 * The original DesignRef and static legacy export remain independently replayable.
 * Listing never compiles HTML: preview is a build-time static route.
 */
export const isResponsiveChat = (design: Design) => design.id === RESPONSIVE_CHAT_ID;
export const exhibitionHref = (design: Design) => isResponsiveChat(design) ? RESPONSIVE_CHAT_PATH : '/explore/' + design.id;
export const exhibitionId = (design: Design) => isResponsiveChat(design) ? 'team-chat/responsive' : design.id;
export async function exhibitionStudioHref(design: Design): Promise<string> {
  if (!isResponsiveChat(design)) return studioHref(design);
  const href = await responsiveChatStudioHref();
  if (!href) throw new Error('반응형 개정판의 Studio 공유 링크를 만들지 못했습니다.');
  return href;
}
let palette: {label:string;colors:string[]} | undefined;
export function responsiveChatPalette() {
  if (palette) return palette;
  const row = getPlatformMaterial({id:RESPONSIVE_CHAT_MATERIALS.palette}) as {ok:boolean;value?:{label:string;seeds:Record<string,string>}};
  if (!row.ok || !row.value?.seeds) throw new Error('반응형 채팅 팔레트를 찾지 못했습니다.');
  palette = {label:row.value.label, colors:Object.values(row.value.seeds).filter(value=>/^#[0-9a-f]{6}$/i.test(value))};
  return palette;
}
