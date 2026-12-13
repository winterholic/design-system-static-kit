// Review-only media composition experiments. No production CSS or compiler mutation.
export const MEDIA_CASES=Object.freeze(['agency-home','stay-detail','wedding-invite','product-landing']);
export const MEDIA_WIDTHS=Object.freeze([1440,1024,390,320]);
export const MEDIA_TREATMENTS=Object.freeze(['baseline','framed','ratio-gallery','ratio-gallery-2']);
const gallery='.kit-gallery[data-layout=masonry]:is([data-count="3"],[data-count="4"],[data-count="6"])';
const item=gallery+'>ul>li';
const span=(selector,n)=>selector+'{grid-column:span '+n+';grid-row:auto}';
const count=(n)=>gallery+'[data-count="'+n+'"]>ul>li';
// Rebalance rows by original aspect ratio, not by stretching portraits to wide boxes.
// Keep DOM order, visible captions, and a small number of clearly defined row plans.
// On narrow screens use natural single-column cards rather than forcing 4:3 crops.
export const RATIO_GALLERY_CSS=[
 gallery+'{container:media-review/inline-size}',
 gallery+'>ul{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-flow:row;grid-auto-rows:auto;align-items:start}',
 item+':nth-child(n){grid-column:span 4;grid-row:auto;min-width:0;min-height:0}',
 ...[[3,[5,3,4]],[4,[8,4,4,8]],[6,[5,3,4,6,4,2]]].flatMap(([n,spans])=>spans.map((s,i)=>span(count(n)+':nth-child('+(i+1)+')',s))),
 item+'>.kit-media{height:auto;min-width:0}',
 item+'>.kit-media>.kit-art-box{height:auto;min-height:0;aspect-ratio:auto!important}',
 item+'>.kit-media>.kit-art-box>svg.kit-art{display:block;position:static;width:100%;height:auto;max-width:100%}',
 item+'>.kit-media>figcaption{position:static;display:block;margin-top:8px;padding:0;background:transparent;color:var(--kit-muted);box-shadow:none;max-width:none;white-space:normal;overflow-wrap:anywhere}',
 '@container media-review (max-width:700px){'+item+':nth-child(n){grid-column:span 6;grid-row:auto}'+item+':nth-child(4n+1),'+item+':nth-child(4n+4){grid-column:span 7}'+item+':nth-child(4n+2),'+item+':nth-child(4n+3){grid-column:span 5}}',
 '@container media-review (max-width:420px){'+item+':nth-child(n){grid-column:1/-1;grid-row:auto}}'
].join('\n');
// Preserve first study for exact replay. Higher-specificity count selectors
// must not out-rank narrow layout; reduce track count as well as item span.
const mobile=gallery+'[data-count]>ul>li:nth-child(n)';
const gridAt=n=>gallery+'>ul{grid-template-columns:repeat('+n+',minmax(0,1fr));grid-auto-rows:auto}'+mobile+'{grid-column:auto;grid-row:auto}';
export const RATIO_GALLERY_2_CSS=[
 RATIO_GALLERY_CSS,
 gallery+'{min-width:0;max-width:100%}',
 gallery+'>ul{min-width:0;max-width:100%;box-sizing:border-box}',
 count(6)+':nth-child(4){grid-column:span 5}',
 count(6)+':nth-child(5){grid-column:span 4}',
 count(6)+':nth-child(6){grid-column:span 3}',
 '@container media-review (max-width:700px){'+gridAt(2)+'}',
 '@container media-review (max-width:420px){'+gridAt(1)+'}',
 '@media(max-width:479px){'+gridAt(1)+'}'
].join('\n');
export const FRAMED_CSS='.kit-gallery[data-layout=masonry] .kit-art-box,.kit-bento-cell>.kit-media>.kit-art-box{background:var(--kit-surface)}';
// The actual geometry of the SVG viewport and source determines crop/letterbox;
// do not declare success just because the existing slice-specific warning vanishes.
export function mediaGeometry(sourceW,sourceH,boxW,boxH,fit){
 if(![sourceW,sourceH,boxW,boxH].every(v=>Number.isFinite(v)&&v>0)||!['slice','meet'].includes(fit))throw Error('Invalid media geometry');
 const sourceRatio=sourceW/sourceH,boxRatio=boxW/boxH;
 const visible=Math.min(sourceRatio/boxRatio,boxRatio/sourceRatio);
 const pct=Math.round((1-visible)*1000)/10;
 return {cropPercent:fit==='slice'?pct:0,letterboxPercent:fit==='meet'?pct:0,sourceRatio,boxRatio};
}
export function sameMedia(before,after){
 return before.length===after.length&&before.every((x,i)=>x.key===after[i].key&&x.label===after[i].label&&x.viewBox===after[i].viewBox&&x.caption===after[i].caption);
}
