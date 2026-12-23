/** Candidate for measured layout defects in the platform render path only.
 * Keep legacy 2.1–2.6 output untouched. New CSS is emitted only for relevant
 * rendered elements, not globally. This changes some 2.7 output bytes:
 * generated evidence and pinned contracts must be reconciled before promotion.
 */
import {mediaCompositionCSS} from '../styles/media-composition.mjs';
import {qualityStudyCSS} from '../styles/template-quality.mjs';
import {RENDER_REVISIONS} from '../catalog/materials-field.mjs';
export function responsiveQualityCSS(blueprint,html){
  const revision=blueprint.materials?.renderRevision;
  if(!RENDER_REVISIONS.includes(revision))return '';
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
  // At 320px the avatar column leaves long messages only ~23.6ch of text.
  // Keep sender and avatar together, then give the message its own full row.
  // The generic wrapper has no semantic role; DOM order and message text stay intact.
  if(html.includes('class="kit-chat-log"')){
    rules.push('@media(max-width:359px){.kit-chat-log li{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:var(--kit-sp-near)}.kit-chat-log li[data-from=me]{grid-template-columns:minmax(0,1fr) auto}.kit-chat-log li>div{display:contents}.kit-chat-log li>.kit-avatar{grid-row:1;grid-column:1}.kit-chat-log li .kit-chat-meta{grid-row:1;grid-column:2}.kit-chat-log li[data-from=me]>.kit-avatar{grid-column:2}.kit-chat-log li[data-from=me] .kit-chat-meta{grid-column:1}.kit-chat-log li .kit-bubble{grid-row:2;grid-column:1/-1;box-sizing:border-box;width:100%;max-width:none;padding-inline:var(--kit-sp-item);font-size:min(var(--kit-t-body),16px);margin:0!important;overflow-wrap:anywhere}}');
  }
  if(revision==='responsive-2'||revision==='responsive-3'||revision==='responsive-4'){
    const templateCSS=qualityStudyCSS(blueprint,html,'quality-study-3');
    if(templateCSS)rules.push(templateCSS);
  }
  if(revision==='responsive-3'||revision==='responsive-4'){
    const mediaCSS=mediaCompositionCSS(html);
    if(mediaCSS)rules.push(mediaCSS);
  }
  // Explicit KPI correction, scoped to the actual registered sparkline only.
  if(revision==='responsive-4'&&html.includes('class="pf-spark"')){
    rules.push('.kit-platform .pf-spark .ch-line{fill:none;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}.kit-platform .pf-spark .ch-m{stroke:var(--kit-surface);stroke-width:1.5}');
  }
  return rules.length?'\n'+rules.join('\n')+'\n':'';
}
