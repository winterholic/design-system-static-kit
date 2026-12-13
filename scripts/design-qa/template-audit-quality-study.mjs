// Closed, authored quality study. Not part of released Blueprint output.
import {compileBlueprint} from '../../src/service/index.mjs';
export const TEMPLATE_QUALITY_REVISION='quality-study-3';
export const TEMPLATE_QUALITY_REVISIONS=Object.freeze(['quality-study-1','quality-study-2',TEMPLATE_QUALITY_REVISION]);
export function qualityStudyCSS(blueprint,html,revision=TEMPLATE_QUALITY_REVISION){
 if(!TEMPLATE_QUALITY_REVISIONS.includes(revision))throw Error('Unregistered quality revision');
 const rules=[];
 // Only actual heading elements: preserve the higher typography roles.
 if(/class="kit-(?:logos|lane|tags|links)"/.test(html)||html.includes('class="kit-lane"')){
  rules.push('.kit-logos :is(h2,h3,h4),.kit-lane :is(h2,h3,h4),.kit-tags :is(h2,h3,h4),.kit-links :is(h2,h3,h4){font-size:max(16px,var(--kit-t-small))}');
 }
 // The source chart plot is 360 SVG units wide; a 13-unit label at 0.8
 // scale still reads at 10.4 CSS pixels. Test actual label overlap separately.
 if(html.includes('class="kit-chart'))rules.push('.kit-chart :is(.ch-t,.ch-v,.ch-vh){font-size:max(13px,var(--kit-t-micro))}');
 if(html.includes('data-product="yes"'))rules.push('.kit-card[data-product=yes]{overflow:visible}.kit-card[data-product=yes]>.kit-card-body{flex:1 0 auto;min-height:0}.kit-card[data-product=yes]>.kit-card-media{flex:none}');
 // Keep the calendar caption visible rather than clipping it into a 1px box.
 if(html.includes('class="kit-calendar"'))rules.push('.kit-calendar caption{position:static;width:auto;height:auto;margin:0;overflow:visible;clip:auto;clip-path:none;white-space:normal;padding-block-end:var(--kit-sp-near)}');
 if(html.includes('class="kit-cta"'))rules.push('.kit-cta :is(h2,h3,h4){max-width:none;text-wrap:balance}');
 // Text-heavy bento cells need more readable width; retain a feature cell
 // spanning the full row in the two-column regime, single column at narrow widths.
 if(html.includes('class="kit-bento"')){
  if(revision==='quality-study-1')rules.push('@container kit (min-width:480px) and (max-width:1399px){.kit-bento{grid-template-columns:repeat(2,minmax(0,1fr))}.kit-bento-cell[data-cell=feature]{grid-column:1/-1;grid-row:auto;min-height:240px}.kit-bento-cell[data-tail]{grid-column:1/-1}}');
  else rules.push('@container kit (min-width:1180px) and (max-width:1399px){.kit-bento:has(>.kit-bento-cell[data-cell=one]>.kit-card):not(:has(>.kit-bento-cell[data-cell=feature]>.kit-media)){grid-template-columns:repeat(2,minmax(0,1fr))}.kit-bento:has(>.kit-bento-cell[data-cell=one]>.kit-card):not(:has(>.kit-bento-cell[data-cell=feature]>.kit-media))>.kit-bento-cell[data-cell=feature]{grid-column:1/-1;grid-row:auto;min-height:240px}.kit-bento:has(>.kit-bento-cell[data-cell=one]>.kit-card):not(:has(>.kit-bento-cell[data-cell=feature]>.kit-media))>.kit-bento-cell[data-tail]{grid-column:1/-1}}');
 }
 // Form and error screens use a narrow centered content column. Share that
 // geometry with the full-width header, rather than enlarging the form.
 if(blueprint.pageType==='auth')rules.push('[data-page=auth] .kit-header{padding-inline:max(var(--kit-gutter),calc((100% - 496px)/2))}');
 if(blueprint.pageType==='error')rules.push('[data-page=error] .kit-main{--kit-cw:min(560px,calc(100% - 2 * var(--kit-gutter)))}[data-page=error] .kit-main>.kit-empty{width:100%}[data-page=error] .kit-header{padding-inline:calc(max(var(--kit-gutter), (100% - 560px)/2) + var(--kit-inset))}');
 if(revision!=='quality-study-1'&&blueprint.pageType==='error')rules.push('@media(max-width:479px){[data-page=error] .kit-empty>p:not([class]){font-size:min(16px,var(--kit-t-lead))}}');
 // At intermediate container sizes a seven-column calendar cannot fit event
 // descriptions. Extend the existing date-marker + full agenda presentation,
 // rather than shrinking or truncating the actual event text.
 if(revision==='quality-study-3'&&html.includes('class="kit-calendar"'))rules.push('@container (max-width:840px){.kit-calendar table{min-width:0}.kit-calendar th,.kit-calendar td{padding:4px 0;text-align:center}.kit-calendar td{height:52px}.kit-calendar td ul{flex-direction:row;flex-wrap:wrap;justify-content:center;gap:2px;margin-top:4px}.kit-calendar td li{width:6px;height:6px;padding:0;border:0;border-radius:50%;background:var(--kit-accent);overflow:hidden;font-size:0;line-height:0}.kit-calendar td li[data-tone=brand]{background:var(--kit-action)}.kit-calendar td li[data-tone=success]{background:var(--kit-success)}.kit-calendar td li[data-tone=warning]{background:var(--kit-warning)}.kit-cal-agenda{display:flex}}');
 // Recover text measure without reducing the user's selected font size.
 if(revision==='quality-study-3'&&html.includes('class="kit-chat'))rules.push('@media(max-width:479px){.kit-chat-log .kit-bubble{padding-inline:8px}}');
 return rules.join('\n');
}
export function compileQualityStudy(blueprint,revision){
 if(!TEMPLATE_QUALITY_REVISIONS.includes(revision))throw Error('Unregistered quality revision');
 const core=compileBlueprint(blueprint,{include:['html','manifest']});
 if(!core.ok)return core;
 const css=qualityStudyCSS(blueprint,core.value.html,revision);
 if(!css)return core;
 if(!core.value.html.includes('</style>'))throw Error('Missing compiler stylesheet');
 return {...core,value:{...core.value,html:core.value.html.replace('</style>',()=> '\n/* ' +revision+' */\n'+css+'\n</style>')}};
}
