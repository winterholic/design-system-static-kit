/** Candidate for measured layout defects in the platform render path only.
 * Keep legacy 2.1–2.6 output untouched. New CSS is emitted only for relevant
 * rendered elements, not globally. This changes some 2.7 output bytes:
 * generated evidence and pinned contracts must be reconciled before promotion.
 */
export function responsiveQualityCSS(blueprint,html){
  if(blueprint.materials?.renderRevision!=='responsive-1')return '';
  const rules=[];
  if(blueprint.pageType==='landing'){
    // Web #420: 320px, 288px content / 19px lead = 27.3ch.
    // Preserve the chosen typography elsewhere; cap only the narrow lead.
    if(html.includes('class="kit-hero-copy')||html.includes('class="kit-section-desc')){
      rules.push('@media(max-width:359px){.kit-hero-copy>p:not(.kit-eyebrow),.kit-section-head>.kit-section-desc{font-size:min(var(--kit-t-lead),18px)}}');
    }
    // Featured plan multiplied insetL (36px) by 1.5 => 54px, off grid.
    // sectionL is a registered density-aware token (36/48/64px).
    if(html.includes('class="kit-plan" data-featured="yes"')){
      rules.push('.kit-plans>.kit-plan[data-featured]{padding-block:var(--kit-sp-section-l)}');
    }
  }
  if(blueprint.shell==='dock'){
    // A navigation label is a control, not a caption. Retain larger choices.
    rules.push('@media(max-width:999px){[data-shell=dock] .kit-nav a{font-size:max(12px,var(--kit-t-caption))}}');
    if(html.includes('class="kit-list')){
      rules.push('.kit-list :is(h2,h3,h4){font-size:max(16px,var(--kit-t-sub))}');
    }
  }
  return rules.length?'\n'+rules.join('\n')+'\n':'';
}
