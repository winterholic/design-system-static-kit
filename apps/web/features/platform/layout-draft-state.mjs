/** Replace only a genuinely different registered purpose. Re-selecting the same purpose must preserve user-authored content and identity. */
/** @param {{slot:string,purpose:string,variant?:Record<string,unknown>,props?:Record<string,unknown>,content?:Record<string,unknown>}[]} fills
 * @param {number} index @param {string} purpose */
export function replaceLayoutPurpose(fills,index,purpose) {
  if(!fills[index]||fills[index].purpose===purpose)return fills;
  return fills.map((fill,i)=>i===index?{slot:fill.slot,purpose}:fill);
}
