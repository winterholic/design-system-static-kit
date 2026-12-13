// Scoped adaptations of pinned Magic UI public MIT effects. Attribution: rights-data.mjs.
// No WebGL/Canvas, external assets, arbitrary SVG input, RAF or random state.
// Each preview has one decorative SVG or bounded CSS artwork, plus readable real text.
export const SURFACE_PRESETS=Object.freeze(["hexagon-pattern","retro-grid","noise-texture","progressive-blur","light-rays","meteors"]);
const CSS='.ext-surface{box-sizing:border-box;min-width:0;max-width:44rem;margin:16px auto;padding:16px;color:var(--kit-text,CanvasText)}.ext-surface h2{font-size:1.1rem;margin:0 0 .75rem}.ext-surface label{padding:8px}.ext-surface input:focus-visible{outline:3px solid var(--kit-focus,currentColor);outline-offset:3px}.ext-surface-stage{position:relative;isolation:isolate;overflow:hidden;min-height:192px;border:1px solid var(--kit-border,currentColor);border-radius:12px;background:var(--kit-surface,Canvas);display:grid;place-items:center;padding:20px;color:var(--kit-text,CanvasText)}.ext-surface-art{position:absolute;inset:0;inline-size:100%;block-size:100%;pointer-events:none;color:var(--kit-link,currentColor)}.ext-surface-copy{position:relative;z-index:1;padding:.65rem 1rem;background:var(--kit-surface,Canvas);color:var(--kit-text,CanvasText);border:1px solid var(--kit-border,currentColor);border-radius:8px;font-weight:700;text-align:center;overflow-wrap:anywhere}.ext-surface .ext-surface-art svg{inline-size:100%;block-size:100%}';
const num=x=>String(Number(x.toFixed(3)));
const svg=body=>'<svg class="ext-surface-art" viewBox="0 0 360 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'+body+'</svg>';
function hexPattern(){
 const r=18,gap=2,stepX=1.5*r+Math.sqrt(3)*gap/2,stepY=Math.sqrt(3)*r+gap,w=stepX*2,h=stepY;
 const centers=[[stepX/2,stepY/2],[stepX*1.5,stepY]];
 const tiles=[];for(const [cx,cy] of centers)for(const dx of [-w,0,w])for(const dy of [-h,0,h]){
 const x=cx+dx,y=cy+dy;if(x+r<0||x-r>w||y+r<0||y-r>h)continue;
 const points=Array.from({length:6},(_,i)=>num(x+r*Math.cos(i*Math.PI/3))+','+num(y+r*Math.sin(i*Math.PI/3))).join(' ');
 tiles.push('<polygon points="'+points+'"/>');
 }
 return svg('<defs><pattern id="ext-surface-hex" width="'+num(w)+'" height="'+num(h)+'" patternUnits="userSpaceOnUse"><g fill="none" stroke="currentColor" stroke-width=".8">'+tiles.join('')+'</g></pattern></defs><rect width="360" height="200" fill="url(#ext-surface-hex)" opacity=".35"/>');
}
function retroGrid(){
 const vertical=Array.from({length:15},(_,i)=>'<path d="M180 68 L'+(i*64-268)+' 200"/>').join('');
 const rows=Array.from({length:12},(_,i)=>{const t=(i+1)/12,y=num(68+132*t*t);return '<path d="M0 '+y+' H360"/>';}).join('');
 return svg('<defs><linearGradient id="ext-retro-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="black"/><stop offset=".45" stop-color="white" stop-opacity=".5"/><stop offset="1" stop-color="white"/></linearGradient><mask id="ext-retro-mask"><rect width="360" height="200" fill="url(#ext-retro-fade)"/></mask></defs><g fill="none" stroke="currentColor" opacity=".55" mask="url(#ext-retro-mask)">'+vertical+rows+'</g>');
}
function noise(){
 return svg('<defs><filter id="ext-noise" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".32" numOctaves="3" seed="23" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs><rect width="360" height="200" filter="url(#ext-noise)" opacity=".16"/>');
}
function progressive(){
 const art='<g fill="none" stroke="currentColor" stroke-width="3"><path d="M-20 180 Q60 10 120 96 T260 70 T390 36"/><path d="M-20 145 Q60 0 120 70 T260 35 T390 10"/><circle cx="75" cy="62" r="34"/><rect x="250" y="100" width="60" height="46" rx="8"/></g>';
 return svg('<defs><g id="ext-blur-art">'+art+'</g>'+[0,1,2].map((i)=>'<clipPath id="ext-blur-band-'+i+'"><rect x="0" y="'+(80+i*40)+'" width="360" height="40"/></clipPath><filter id="ext-blur-filter-'+i+'"><feGaussianBlur stdDeviation="'+[1,3,7][i]+'"/></filter>').join('')+'<clipPath id="ext-blur-clear"><rect width="360" height="80"/></clipPath></defs><g opacity=".55"><use href="#ext-blur-art" clip-path="url(#ext-blur-clear)"/>'+[0,1,2].map(i=>'<g clip-path="url(#ext-blur-band-'+i+')"><use href="#ext-blur-art" filter="url(#ext-blur-filter-'+i+')"/></g>').join('')+'</g>');
}
function rays(){
 return svg('<defs><radialGradient id="ext-rays-glow"><stop stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient><linearGradient id="ext-rays-beam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".35"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><ellipse cx="180" cy="6" rx="150" ry="140" fill="url(#ext-rays-glow)"/><g fill="url(#ext-rays-beam)"><path d="M48 0H72L174 200H88Z"/><path d="M160 0H185L260 200H150Z"/><path d="M270 0H288L345 200H234Z"/></g>');
}
function meteors(){
 const trails=[[46,30],[130,12],[245,48],[310,10],[105,122],[275,146]].map(([x,y])=>'<g transform="translate('+x+' '+y+') rotate(-32)"><path d="M0 0H62" stroke="url(#ext-meteor-tail)" stroke-width="2"/><circle r="2" fill="currentColor"/></g>').join('');
 return svg('<defs><linearGradient id="ext-meteor-tail"><stop stop-color="currentColor" stop-opacity=".85"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><g class="ext-meteor-group">'+trails+'</g>');
}
const definitions={
 'hexagon-pattern':{label:'Hexagon pattern',art:hexPattern},
 'retro-grid':{label:'Retro perspective grid',art:retroGrid},
 'noise-texture':{label:'Noise texture',art:noise},
 'progressive-blur':{label:'Progressive blur',art:progressive},
 'light-rays':{label:'Light rays',art:rays},
 meteors:{label:'Meteor trails',art:meteors,motion:true}
};
const motionCSS='@media(prefers-reduced-motion:no-preference){#ext-surface-motion:checked~.ext-surface-stage .ext-meteor-group{animation:ext-meteor-pass 2s ease-out 1}}@keyframes ext-meteor-pass{from{transform:translate(32px,-18px);opacity:.4}to{transform:translate(0,0);opacity:1}}';
export function surfaceStudy(preset){
 if(!SURFACE_PRESETS.includes(preset))throw new TypeError('EXT_SURFACE_PRESET');
 const d=definitions[preset];
 return {sourceId:'magic-ui-'+preset,css:CSS+(d.motion?motionCSS:''),html:'<section class="ext-surface" data-ext-surface="'+preset+'"><h2>'+d.label+'</h2>'+(d.motion?'<input type="checkbox" id="ext-surface-motion"><label for="ext-surface-motion">Preview trail motion</label>':'')+'<div class="ext-surface-stage">'+d.art()+'<span class="ext-surface-copy">Surface preview</span></div></section>'};
}
