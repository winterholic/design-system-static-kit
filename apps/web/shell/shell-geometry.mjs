/** Web typography and spacing projection. Preserve responsive application geometry.
 * The role values are read from the public registry, never reconstructed from labels. */
export const SHELL_TYPE_ID='type-system:doc-handbook';
export const SHELL_SPACING_ID='spacing:comfortable';
export const SHELL_SPACING_MAP=Object.freeze({'--space-1':'tight','--space-2':'near','--space-3':'item','--space-4':'head','--space-5':'gap','--space-6':'sectionM','--space-7':'sectionL','--tap-min':'control'});
/** @param {Record<string,any>|undefined} record */
export function projectShellSpacing(record){
  if(record?.id!==SHELL_SPACING_ID||!record.tokens)return null;
  const entries=Object.entries(SHELL_SPACING_MAP).map(([name,key])=>[name,record.tokens[key]]);
  if(entries.some(([,value])=>!Number.isInteger(value)||value<=0||value%4!==0))return null;
  if(record.tokens.control<44)return null;
  return Object.fromEntries(entries.map(([name,value])=>[name,value+'px']));
}
/** @param {Record<string,any>|undefined} specimen */
export function projectShellType(specimen){
  if(specimen?.id!==SHELL_TYPE_ID)return null;
  const body=specimen.roles?.['body-md'],small=specimen.roles?.['body-sm'],caption=specimen.roles?.caption,label=specimen.roles?.['label-md'],display=specimen.roles?.['display-lg'],heading=specimen.roles?.['heading-1'],code=specimen.roles?.code;
  const roles=[body,small,caption,label,display,heading,code];
  if(roles.some(role=>!role||typeof role.fontFamily!=='string'||!role.fontFamily.trim()||/[{};<>]/.test(role.fontFamily)||!Number.isFinite(role.weight)||role.weight<100||role.weight>900||!Number.isFinite(role.lineHeight)||role.lineHeight<1||role.lineHeight>2.5||!Number.isFinite(role.sizePx?.mobile)||role.sizePx.mobile<11||role.sizePx.mobile>64))return null;
  if(body.sizePx.mobile<16)return null;
  return {'--font-sans':body.fontFamily,'--font-heading':heading.fontFamily,'--font-mono':code.fontFamily,
    '--text-xs':caption.sizePx.mobile/16+'rem','--text-sm':small.sizePx.mobile/16+'rem','--text-md':body.sizePx.mobile/16+'rem',
    '--leading-body':String(body.lineHeight),'--leading-tight':String(display.lineHeight),'--leading-section':String(heading.lineHeight),
    '--weight-regular':String(body.weight),'--weight-strong':String(label.weight),'--weight-heading':String(display.weight)};
}
