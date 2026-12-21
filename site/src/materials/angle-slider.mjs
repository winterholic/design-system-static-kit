// A range input owns the value, keyboard interaction and form submission.
// The pointer dial is a second, non-focusable presentation of that input.
export const ANGLE_SLIDER_CSS='[data-kit-angle-slider] svg[data-kit-angle-dial]{display:block;width:min(100%,144px);height:auto;margin-inline:auto;touch-action:none;color:var(--kit-control-fg);cursor:crosshair}[data-kit-angle-slider]:has(input:disabled) svg[data-kit-angle-dial]{cursor:default;touch-action:auto}[data-kit-angle-slider] output{display:block;text-align:center;color:var(--kit-text);font-variant-numeric:tabular-nums}';
export const ANGLE_SLIDER_RUNTIME=`;(function(){
 document.querySelectorAll('[data-kit-angle-slider]').forEach(function(root){
  if(root.dataset.angleMounted==='true')return;
  const input=root.querySelector('input[type=range]'),dial=root.querySelector('[data-kit-angle-dial]'),needle=dial?.querySelector('line'),out=root.querySelector('output');
  if(!input||!dial||!needle||!out)return;root.dataset.angleMounted='true';
  let active=null,changed=false,controller=null;
  const sync=()=>{const v=input.valueAsNumber;if(!Number.isFinite(v))return;needle.setAttribute('transform','rotate('+v+' 50 50)');out.textContent=v+'°';input.setAttribute('aria-valuetext',v+'°');};
  const point=ev=>{if(input.disabled)return;const r=dial.getBoundingClientRect(),x=ev.clientX-r.left-r.width/2,y=ev.clientY-r.top-r.height/2;if(!r.width||!r.height||!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x,y)<3)return;const v=(Math.round(Math.atan2(x,-y)*180/Math.PI)+360)%360;if(v===input.valueAsNumber)return;input.value=String(v);changed=true;input.dispatchEvent(new Event('input',{bubbles:true}));};
  const release=(commit=false)=>{const id=active;active=null;if(id!==null&&dial.hasPointerCapture(id))dial.releasePointerCapture(id);if(commit&&changed)input.dispatchEvent(new Event('change',{bubbles:true}));changed=false;};
  const unmount=()=>{controller?.abort();controller=null;release();sync();};
  const mount=()=>{if(controller)return;controller=new AbortController();const opts={signal:controller.signal};input.addEventListener('input',sync,opts);input.addEventListener('change',sync,opts);input.form?.addEventListener('reset',()=>queueMicrotask(sync),opts);
   dial.addEventListener('pointerdown',ev=>{if(input.disabled||active!==null||ev.button!==0)return;try{dial.setPointerCapture(ev.pointerId);}catch{return;}active=ev.pointerId;input.focus({preventScroll:true});point(ev);},opts);
   dial.addEventListener('pointermove',ev=>{if(ev.pointerId===active)point(ev);},opts);
   for(const name of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(name,ev=>{if(ev.pointerId===active)release(true);},opts);sync();};
  window.addEventListener('pagehide',unmount);window.addEventListener('pageshow',mount);mount();
 });
})();`;
export const angleSliderParts=html=>html.includes('data-kit-angle-slider="true"')?{css:ANGLE_SLIDER_CSS,script:ANGLE_SLIDER_RUNTIME}:{css:'',script:''};
