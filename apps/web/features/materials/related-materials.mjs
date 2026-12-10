// Projection only: the rank and score are Core's, and a candidate is not a successful full assembly.
export const RELATED_LIMIT=6;
export const RELATED_LABELS=Object.freeze({'palette':'팔레트','subtoken-set':'서브토큰 세트','type-system':'타이포 시스템','family':'시각 패밀리'});
/** @param {string|null} active @param {readonly string[]} kinds */
export function relatedKind(active,kinds){return active && kinds.includes(active) && Object.hasOwn(RELATED_LABELS,active)?active:null;}
/** @param {string[]} selected @param {string} kind */
export function relationAnchors(selected,kind){return [...new Set(selected.filter(id=>!id.startsWith(kind+':')))];}
/** @param {string} id @param {'light'|'dark'} mode */
export function relatedMaterialHref(id,mode){
  const split=id.indexOf(':'); if(split<1)return null;
  const kind=id.slice(0,split), short=id.slice(split+1);
  if(kind==='palette')return '/materials/color?'+new URLSearchParams({palette:short,mode,tab:'sets',browse:'1'});
  if(kind==='type-system')return '/materials/typography?'+new URLSearchParams({system:short,view:'specimen',mode});
  if(kind==='family'||kind==='subtoken-set')return '/components?'+new URLSearchParams({q:id,kind});
  return null;
}

/** Layout accept strings are the registered slot contract, not a computed guarantee.
 * @param {string} id
 */
export function slotMaterialHref(id) {
  if(/^purpose:[a-z0-9-]+\.[a-z0-9-]+$/.test(id))return '/components/purpose/'+id.slice(8).replace('.', '/');
  if(/^group:[a-z0-9-]+$/.test(id))return '/components?'+new URLSearchParams({q:'purpose:'+id.slice(6)+'.',kind:'purpose-family'});
  if(/^layout:[a-z0-9-]+$/.test(id))return '/components/'+id;
  return null;
}
