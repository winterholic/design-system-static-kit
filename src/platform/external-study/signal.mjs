// Scoped adaptations of pinned Magic UI MIT files: glyph-matrix, animated-beam, icon-cloud.
// No inference, external actions, image data, framework/runtime imports or continuous animation.
// Stable source and deterministic geometry; native controls, accessible textual alternatives.
import {escapeHTML as e} from '../../escape-html.mjs';
export const SIGNAL_PRESETS=Object.freeze(["glyph-matrix","animated-beam","icon-cloud"]);
const states=['idle','working','complete','error'];
const defaults={
 'glyph-matrix':{label:'Assistant status',state:'working',seed:23},
 'animated-beam':{labels:['Input','Process','Output'],state:'working'},
 'icon-cloud':{items:['Code','Data','Search','Files','Tasks','Notes','Logs','Build']}
};
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const line=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
export function signalContent(preset,input){
 if(!SIGNAL_PRESETS.includes(preset))throw new TypeError('Unknown signal preset');
 const d=defaults[preset],x=input===undefined?d:input;
 if(!plain(x)||Object.keys(x).some(k=>!Object.hasOwn(d,k))||Object.keys(d).some(k=>!Object.hasOwn(x,k)))throw new TypeError('Expected exact signal content fields');
 if(preset==='glyph-matrix'){if(!line(x.label,80)||!states.includes(x.state)||!Number.isInteger(x.seed)||x.seed<0||x.seed>65535)throw new TypeError('Invalid glyph state or seed');return {label:x.label,state:x.state,seed:x.seed};}
 if(preset==='animated-beam'){if(!Array.isArray(x.labels)||x.labels.length!==3||!Array.from(x.labels).every(t=>line(t,40))||!states.includes(x.state))throw new TypeError('Expected three short node labels and state');return {labels:Array.from(x.labels),state:x.state};}
 if(!Array.isArray(x.items)||x.items.length<3||x.items.length>16||!Array.from(x.items).every(t=>line(t,40)))throw new TypeError('Expected 3 to 16 short labels');
 return {items:Array.from(x.items)};
}
const css='.ext-signal{box-sizing:border-box;max-width:44rem;min-width:0;margin:16px auto;padding:16px;color:var(--kit-text,CanvasText)}.ext-signal h2{font-size:1.1rem;margin:0 0 12px}.ext-signal button,.ext-signal select,.ext-signal input{font:inherit;min-height:44px;max-width:100%}.ext-signal button,.ext-signal select{color:inherit;background:var(--kit-surface,Canvas);border:1px solid var(--kit-border,currentColor);border-radius:8px;padding:8px 12px}.ext-signal :is(button,select,input):focus-visible{outline:3px solid var(--kit-focus,currentColor);outline-offset:3px}.ext-signal-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0}.ext-signal-stage{display:grid;gap:8px;min-width:0;padding:12px;border:1px solid var(--kit-border,currentColor);border-radius:12px;background:var(--kit-surface,Canvas);overflow:hidden}.ext-signal svg{display:block;width:100%;max-height:240px;color:var(--kit-link,currentColor)}.ext-signal output{font-weight:700;overflow-wrap:anywhere}.ext-signal p,.ext-signal li{overflow-wrap:anywhere}.ext-signal [data-tone=error]{border-color:var(--kit-control-error,currentColor)}.ext-signal [data-tone=complete]{border-color:var(--kit-success,currentColor)}.ext-signal input[type=range]{width:min(100%,18rem);accent-color:var(--kit-link,currentColor)}';
const stateSelect=(state)=>'<label for="ext-signal-state">Preview state</label><select id="ext-signal-state">'+states.map(v=>'<option value="'+v+'"'+(v===state?' selected':'')+'>'+v+'</option>').join('')+'</select>';
const svg=body=>'<svg viewBox="0 0 320 160" aria-hidden="true" focusable="false">'+body+'</svg>';
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function glyphFrames(seed){
 const glyphs=['0','1','+','·','*','/'],rng=random(seed),n=12*6,initial=Array.from({length:n},()=>glyphs[Math.floor(rng()*glyphs.length)]);
 return [initial, ...Array.from({length:3},(_,frame)=>initial.map((g,i)=>(i+frame)%7===0?glyphs[Math.floor(rng()*glyphs.length)]:g))];
}
function glyph(c){
 const frames=glyphFrames(c.seed),art=svg('<g font-family="monospace" font-size="16" fill="currentColor">'+frames[0].map((g,i)=>'<text data-ext-glyph="'+i+'" x="'+(14+(i%12)*26)+'" y="'+(22+Math.floor(i/12)*24)+'" opacity="'+(.75-Math.floor(i/12)*.08).toFixed(2)+'">'+g+'</text>').join('')+'</g>');
 const script=';(()=>{const frames='+JSON.stringify(frames)+',nodes=[...document.querySelectorAll("[data-ext-glyph]")],button=document.getElementById("ext-signal-frame");if(!button)return;let i=0;button.addEventListener("click",()=>{i=(i+1)%frames.length;nodes.forEach((n,j)=>n.textContent=frames[i][j]);});})();';
 return {html:'<p>'+e(c.label)+'</p><div class="ext-signal-controls">'+stateSelect(c.state)+'<button type="button" id="ext-signal-frame">Next static frame</button></div><div class="ext-signal-stage" data-tone="'+c.state+'">'+art+'<output id="ext-signal-result" aria-live="polite">'+c.state+'</output><p>Local state preview only; not connected to a model.</p></div>',script};
}
function beam(c){
 const xy=[[32,100],[160,50],[288,100]],edge=(a,b)=>'M '+a[0]+' '+a[1]+' Q '+((a[0]+b[0])/2)+' '+(Math.min(a[1],b[1])-18)+' '+b[0]+' '+b[1];
 const paths=[edge(xy[0],xy[1]),edge(xy[1],xy[2])];
 const art=svg('<g stroke="currentColor" fill="none">'+paths.map(d=>'<path d="'+d+'" stroke-opacity=".35" stroke-width="2"/><path class="ext-signal-beam" d="'+d+'" pathLength="100" stroke-width="3" stroke-dasharray="18 82" stroke-dashoffset="0"/>').join('')+'</g>'+xy.map(([x,y],i)=>'<g><circle cx="'+x+'" cy="'+y+'" r="15" fill="var(--kit-surface,Canvas)" stroke="currentColor" stroke-width="2"/><text x="'+x+'" y="'+(y+5)+'" fill="currentColor" text-anchor="middle" font-size="13">'+(i+1)+'</text></g>').join(''));
 return {html:'<div class="ext-signal-controls">'+stateSelect(c.state)+'<input type="checkbox" id="ext-signal-motion"><label for="ext-signal-motion">Preview flow</label></div><div class="ext-signal-stage" data-tone="'+c.state+'">'+art+'<ol>'+c.labels.map(v=>'<li>'+e(v)+'</li>').join('')+'</ol><output id="ext-signal-result" aria-live="polite">'+c.state+'</output><p>Synthetic connection; no external task is executed.</p></div>',css:'.ext-signal-stage:not([data-tone=working]) .ext-signal-beam{opacity:.25}@media(prefers-reduced-motion:no-preference){.ext-signal-controls:has(#ext-signal-motion:checked)+.ext-signal-stage[data-tone=working] .ext-signal-beam{animation:ext-signal-flow 2s linear 2}}@keyframes ext-signal-flow{to{stroke-dashoffset:-100}}'};
}
export function sphereProjection(count,yaw=0,pitch=0){
 if(!Number.isInteger(count)||count<3||count>16||![yaw,pitch].every(x=>Number.isFinite(x)&&Math.abs(x)<=180))throw new TypeError('EXT_SIGNAL_PROJECTION');
 const a=yaw*Math.PI/180,b=pitch*Math.PI/180,inc=Math.PI*(3-Math.sqrt(5)),round=x=>Math.round(x*1000)/1000;
 return Array.from({length:count},(_,i)=>{const y=2*i/count-1+1/count,r=Math.sqrt(1-y*y),x=Math.cos(i*inc)*r,z=Math.sin(i*inc)*r,rx=x*Math.cos(a)-z*Math.sin(a),rz=x*Math.sin(a)+z*Math.cos(a),ry=y*Math.cos(b)-rz*Math.sin(b),depth=y*Math.sin(b)+rz*Math.cos(b);return {id:i,x:round(160+rx*62),y:round(80+ry*62),radius:round(6+(depth+1)*2),depth:round(depth)};}).sort((x,y)=>x.depth-y.depth||x.id-y.id);
}
function cloud(c){
 const projections=[-60,-30,0,30,60].map(yaw=>sphereProjection(c.items.length,yaw,0)),initial=projections[2];
 const art=svg('<ellipse cx="160" cy="80" rx="65" ry="65" fill="none" stroke="currentColor" opacity=".22"/><g id="ext-cloud-points">'+initial.map(p=>'<g data-ext-cloud="'+p.id+'" transform="translate('+p.x+' '+p.y+')"><circle r="'+p.radius+'" fill="var(--kit-surface,Canvas)" stroke="currentColor" opacity="'+(.5+(p.depth+1)*.25)+'"/><text text-anchor="middle" y="3" font-size="8" fill="currentColor">'+(p.id+1)+'</text></g>').join('')+'</g>');
 const script=';(()=>{const frames='+JSON.stringify(projections)+',control=document.getElementById("ext-cloud-yaw"),root=document.getElementById("ext-cloud-points");if(!control||!root)return;const nodes=[...root.querySelectorAll("[data-ext-cloud]")];control.addEventListener("input",()=>{const points=frames[Math.max(0,Math.min(4,Number(control.value)))];for(const p of points){const n=nodes.find(x=>Number(x.dataset.extCloud)===p.id);n.setAttribute("transform","translate("+p.x+" "+p.y+")");n.querySelector("circle").setAttribute("r",p.radius);n.querySelector("circle").setAttribute("opacity",.5+(p.depth+1)*.25);root.appendChild(n);}});})();';
 return {html:'<div class="ext-signal-stage">'+art+'<label for="ext-cloud-yaw">Rotate spatial arrangement</label><input type="range" id="ext-cloud-yaw" min="0" max="4" step="1" value="2"><ol>'+c.items.map(t=>'<li>'+e(t)+'</li>').join('')+'</ol><p>Synthetic spatial layout, not a geographic map.</p></div>',script};
}
const stateScript=';(()=>{const s=document.getElementById("ext-signal-state"),stage=document.querySelector(".ext-signal-stage"),out=document.getElementById("ext-signal-result");if(!s||!stage||!out)return;s.addEventListener("change",()=>{stage.dataset.tone=s.value;out.textContent=s.value;});})();';
export function signalStudy(preset,input){
 const content=signalContent(preset,input),d=preset==='glyph-matrix'?glyph(content):preset==='animated-beam'?beam(content):cloud(content);
 return {sourceId:'magic-ui-'+preset,content,html:'<section class="ext-signal" data-ext-signal="'+preset+'"><h2>'+preset.replaceAll('-',' ')+'</h2>'+d.html+'</section>',css:css+(d.css??''),script:(d.script??'')+(preset==='icon-cloud'?'':stateScript)};
}
