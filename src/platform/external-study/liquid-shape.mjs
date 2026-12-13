// Adapted from Libraries.dev liquid-gooey (MIT), 9194b0e215390773abbc753da506b35a081ad501.
// geometry.ts: CSS-style per-corner overlap clamping; spring.ts: fixed-step simulation.
// Changes: closed bounded inputs, fixed preset, finite samples, no DOM measurement or runtime dependency.
export function liquidPath(x,y,w,h,radii){
 if(![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||w>400||h>400||!Array.isArray(radii)||radii.length!==4||!radii.every(r=>Number.isFinite(r)&&r>=0&&r<=400))throw new TypeError('EXT_LIQUID_GEOMETRY');
 let [tl,tr,br,bl]=radii;const f=Math.min(1,w/Math.max(1e-6,tl+tr),w/Math.max(1e-6,bl+br),h/Math.max(1e-6,tl+bl),h/Math.max(1e-6,tr+br));
 [tl,tr,br,bl]=[tl,tr,br,bl].map(v=>v*f);
 return 'M '+(x+tl)+' '+y+' H '+(x+w-tr)+' A '+tr+' '+tr+' 0 0 1 '+(x+w)+' '+(y+tr)+' V '+(y+h-br)+' A '+br+' '+br+' 0 0 1 '+(x+w-br)+' '+(y+h)+' H '+(x+bl)+' A '+bl+' '+bl+' 0 0 1 '+x+' '+(y+h-bl)+' V '+(y+tl)+' A '+tl+' '+tl+' 0 0 1 '+(x+tl)+' '+y+' Z';
}
export function liquidSpring(){
 const dt=1/240,values=[0];let x=0,v=0;
 // Fixed bounded 1.2 s sample window; no convergence loop or arbitrary configuration.
 for(let i=1;i<=288;i++){v+=(-190*(x-1)-26*v)*dt;x+=v*dt;if(i%6===0)values.push(Math.round(x*10000)/10000);}
 values[values.length-1]=1;return {duration:1200,values,easing:'linear('+values.join(', ')+')'};
}
export function liquidShape(){
 const path=liquidPath(45,34,104,72,[36,36,36,36]),spring=liquidSpring();
 const html='<svg class="ext-liquid-svg" viewBox="0 0 260 140" aria-hidden="true"><defs><filter id="ext-liquid-filter" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur"/><feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"/></filter></defs><g filter="url(#ext-liquid-filter)" fill="currentColor"><path d="'+path+'"/><path class="ext-liquid-piece" d="'+path+'"/></g></svg><span class="ext-next-copy">Liquid silhouette · static text</span>';
 const css='.ext-liquid-svg{width:min(100%,260px);height:auto;color:var(--kit-link,currentColor)}.ext-liquid-piece{transform:translateX(70px)}#ext-next-trigger:checked~.ext-next-stage .ext-liquid-piece{transform:translateX(0)}@media(prefers-reduced-motion:no-preference){.ext-liquid-piece{transition:transform 1.2s cubic-bezier(.22,1,.36,1)}@supports(transition-timing-function:linear(0,1)){.ext-liquid-piece{transition-timing-function:'+spring.easing+'}}}';
 return {html,css};
}
