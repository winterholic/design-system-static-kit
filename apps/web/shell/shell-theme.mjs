/** Fixed shell material identity. The app does not synthesize Core colors. */
export const SHELL_COLOR_REQUEST=Object.freeze({palette:'palette:static-kit',set:'subtoken-set:standard',mode:'light'});
export const SHELL_COLOR_MAP=Object.freeze({
  '--color-bg':'--kit-canvas','--color-surface':'--kit-surface','--color-fg':'--kit-text','--color-muted':'--kit-muted','--color-line':'--kit-border',
  '--color-accent':'--kit-action','--color-accent-fg':'--kit-onAction','--color-link':'--kit-link','--color-focus':'--kit-focus',
  '--color-action-hover':'--kit-action-hover','--color-on-action-hover':'--kit-onActionHover',
  '--color-action-active':'--kit-action-active','--color-on-action-active':'--kit-onActionActive',
  '--color-control-bg':'--kit-control-bg','--color-control-fg':'--kit-control-fg','--color-control-border':'--kit-control-border',
  '--color-control-hover-border':'--kit-control-hover-border','--color-control-active-border':'--kit-control-active-border',
  '--color-disabled-bg':'--kit-control-disabled-bg','--color-disabled-fg':'--kit-control-disabled-fg',
  '--color-success':'--kit-success','--color-danger':'--kit-danger','--color-card-hover':'--kit-card-hover',
});
/** All-or-nothing projection: no partial palette or unsafe CSS injection.
 * @param {Record<string,string>|undefined} vars
 */
export function projectShellColors(vars){
  const entries=Object.entries(SHELL_COLOR_MAP).map(([name,role])=>[name,vars?.[role]]);
  if(entries.some(([,value])=>typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value)))return null;
  return Object.fromEntries(entries);
}
