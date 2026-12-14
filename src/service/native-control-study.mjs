// Independent browser-standard study; no upstream implementation or package is used.
// Internal candidate, not a registered material or public API.
import {assembleComponents} from './platform-components.mjs';
import {guard,ok,fail,isPlain,badRequest,checkKeys} from './envelope.mjs';
import {escapeHTML as e} from '../escape-html.mjs';
import {attachNativeStudy} from './native-study-assembly.mjs';
import {assembleRegisteredControl} from './native-registered-control.mjs';
export const NATIVE_CONTROL_STUDIES=Object.freeze(["cascade-select","inline-edit","angle-slider"]);
const defaults={"cascade-select":{"groups":[{"id":"build","label":"Build","options":[{"id":"lint","label":"Lint"},{"id":"test","label":"Test"}]},{"id":"release","label":"Release","options":[{"id":"preview","label":"Preview"},{"id":"publish","label":"Publish","disabled":true}]},{"id":"archive","label":"Archive","options":[]}],"group":"build","option":"lint"},"inline-edit":{"value":"Release checklist"},"angle-slider":{"value":45}};
const plain=(v,keys)=>isPlain(v)&&Object.keys(v).every(k=>keys.includes(k));
const validText=v=>typeof v==='string'&&v.length>=1&&v.length<=80&&v===v.trim()&&!/[\x00-\x1f\x7f]/.test(v);
const id=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(v);
const unique=a=>new Set(a.map(x=>x.id)).size===a.length;
export function normalizeNativeControl(preset,content){
 if(!NATIVE_CONTROL_STUDIES.includes(preset))return null;
 const c=content===undefined?defaults[preset]:content;
 if(preset==='inline-edit')return plain(c,['value'])&&validText(c.value)?{value:c.value}:null;
 if(preset==='angle-slider')return plain(c,['value'])&&Number.isInteger(c.value)&&c.value>=0&&c.value<=359?{value:c.value}:null;
 if(!plain(c,['groups','group','option'])||!Array.isArray(c.groups)||c.groups.length<1||c.groups.length>8||typeof c.group!=='string'||typeof c.option!=='string')return null;
 const groups=[];
 for(const g of c.groups){
  if(!plain(g,['id','label','options'])||!id(g.id)||!validText(g.label)||!Array.isArray(g.options)||g.options.length>12)return null;
  const options=[];
  for(const o of g.options){
   if(!plain(o,['id','label','disabled'])||!id(o.id)||!validText(o.label)||('disabled' in o&&typeof o.disabled!=='boolean'))return null;
   options.push({id:o.id,label:o.label,disabled:o.disabled===true});
  }
  if(!unique(options))return null;
  groups.push({id:g.id,label:g.label,options});
 }
 if(!unique(groups))return null;
 const group=groups.find(g=>g.id===c.group);
 if((c.group!==''&&!group)||(c.option!==''&&!group?.options.some(o=>o.id===c.option&&!o.disabled)))return null;
 return {groups,group:c.group,option:c.option};
}
const css=".nc-study{box-sizing:border-box;max-width:44rem;margin:16px auto;padding:16px;color:var(--kit-text,CanvasText);overflow-wrap:anywhere}.nc-study h2{margin:0 0 8px;font-size:1.2rem}.nc-study p{margin:8px 0;line-height:1.5}.nc-study label{display:grid;gap:4px;margin:8px 0;min-width:0}.nc-study :is(input,select,button){box-sizing:border-box;font:inherit;color:inherit;background:var(--kit-surface,Canvas);border:1px solid var(--kit-border,currentColor);border-radius:6px;min-height:44px;max-width:100%;padding:8px}.nc-study :is(input,select){width:100%;min-width:0}.nc-study :is(button,input,select):focus-visible{outline:3px solid var(--kit-focus,currentColor);outline-offset:2px}.nc-study :disabled{opacity:.6}.nc-study [hidden]{display:none!important}.nc-study output{display:block;margin-top:8px;min-height:1.5em}.nc-actions{display:flex;flex-wrap:wrap;gap:8px}.nc-dial{display:block;width:min(100%,200px);height:auto;margin:8px auto;touch-action:none;cursor:crosshair;color:var(--kit-link,currentColor)}.nc-dial circle{fill:none;stroke:currentColor;stroke-width:1.5}.nc-dial line{stroke:currentColor;stroke-width:3;stroke-linecap:round}.nc-study input[type=range]{padding:0;accent-color:var(--kit-link,currentColor)}";
const script=";(()=>{for(const root of document.querySelectorAll('[data-native-control]')){\n const q=s=>root.querySelector(s),out=q('output');\n if(root.dataset.nativeControl==='cascade-select'){\n  const parent=q('[data-nc-parent]'),child=q('[data-nc-child]');\n  const report=()=>{out.textContent=child.value?parent.selectedOptions[0].textContent+' / '+child.selectedOptions[0].textContent:child.disabled?'No available options':'Choose an option';};\n  parent.addEventListener('change',()=>{\n   const t=[...root.querySelectorAll('template[data-nc-group]')].find(t=>t.dataset.ncGroup===parent.value);\n   child.replaceChildren(new Option('Choose an option',''));\n   if(t)child.append(t.content.cloneNode(true));\n   child.disabled=!parent.value||![...child.options].some(o=>o.value&&!o.disabled);\n   child.value='';report();\n  });child.addEventListener('change',report);\n }else if(root.dataset.nativeControl==='inline-edit'){\n  const display=q('[data-nc-display]'),edit=q('[data-nc-edit]'),panel=q('[data-nc-panel]'),input=q('input');let saved=display.textContent;\n  const close=()=>{panel.hidden=true;edit.hidden=false;edit.focus();};\n  const commit=()=>{const v=input.value.trim();if(!v||v.length>80||/[\\x00-\\x1f\\x7f]/.test(v)){input.setAttribute('aria-invalid','true');out.textContent='Enter 1–80 characters';input.focus();return;}saved=v;display.textContent=v;out.textContent='Saved locally';close();};\n  const cancel=()=>{input.value=saved;out.textContent='Cancelled';close();};\n  edit.addEventListener('click',()=>{input.value=saved;input.removeAttribute('aria-invalid');out.textContent='';panel.hidden=false;edit.hidden=true;input.focus();input.select();});\n  q('[data-nc-save]').addEventListener('click',commit);q('[data-nc-cancel]').addEventListener('click',cancel);\n  input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');out.textContent='';});\n  panel.addEventListener('keydown',ev=>{if(ev.isComposing||ev.keyCode===229)return;if(ev.key==='Escape'){ev.preventDefault();cancel();}else if(ev.key==='Enter'&&ev.target===input){ev.preventDefault();commit();}});\n }else{\n  const slider=q('[data-nc-range]'),number=q('[data-nc-number]'),dial=q('svg'),needle=q('[data-nc-needle]');let value=Number(slider.value);\n  const set=v=>{if(!Number.isFinite(v))return;value=Math.min(359,Math.max(0,Math.round(v)));slider.value=String(value);number.value=String(value);number.removeAttribute('aria-invalid');needle.setAttribute('transform','rotate('+value+' 50 50)');out.textContent=value+'°';};\n  slider.addEventListener('input',()=>set(Number(slider.value)));\n  number.addEventListener('input',()=>{if(number.value!==''&&number.validity.valid)set(number.valueAsNumber);else number.setAttribute('aria-invalid','true');});\n  number.addEventListener('change',()=>set(Number.isFinite(number.valueAsNumber)?number.valueAsNumber:value));number.addEventListener('blur',()=>set(value));\n  let active=null;const point=ev=>{const b=dial.getBoundingClientRect(),x=ev.clientX-b.left-b.width/2,y=ev.clientY-b.top-b.height/2;if(Math.hypot(x,y)<3)return;set((Math.round(Math.atan2(x,-y)*180/Math.PI)+360)%360);};\n  dial.addEventListener('pointerdown',ev=>{if(active!==null||ev.button!==0)return;active=ev.pointerId;dial.setPointerCapture(active);point(ev);});\n  dial.addEventListener('pointermove',ev=>{if(ev.pointerId===active)point(ev);});\n  for(const event of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(event,ev=>{if(ev.pointerId===active)active=null;});\n }\n}})();";
const option=(o,selected)=>'<option value="'+e(o.id)+'"'+(o.disabled?' disabled':'')+(selected===o.id?' selected':'')+'>'+e(o.label)+'</option>';
function render(p,c){
 if(p==='cascade-select'){
  const g=c.groups.find(g=>g.id===c.group),o=g?.options.find(o=>o.id===c.option),disabled=!g?.options.some(o=>!o.disabled);
  return '<h2>Dependent selection</h2><p>Changing the first selection clears the second.</p><label>Category<select data-nc-parent><option value="">Choose a category</option>'+c.groups.map(g=>option(g,c.group)).join('')+'</select></label><label>Action<select data-nc-child'+(disabled?' disabled':'')+'><option value="">Choose an option</option>'+(g?.options.map(o=>option(o,c.option)).join('')??'')+'</select></label>'+c.groups.map(g=>'<template data-nc-group="'+e(g.id)+'">'+g.options.map(o=>option(o,'')).join('')+'</template>').join('')+'<output aria-live="polite">'+e(o?g.label+' / '+o.label:disabled?'No available options':'Choose an option')+'</output>';
 }
 if(p==='inline-edit')return '<h2>Inline editing</h2><p data-nc-display>'+e(c.value)+'</p><button type="button" data-nc-edit>Edit label</button><div data-nc-panel hidden><label>Label<input maxlength="80" value="'+e(c.value)+'"></label><div class="nc-actions"><button type="button" data-nc-save>Save</button><button type="button" data-nc-cancel>Cancel</button></div></div><output aria-live="polite"></output>';
 return '<h2>Angle selection</h2><p>Drag the dial or use the labelled range and number field. Zero points up; clockwise increases the angle.</p><svg class="nc-dial" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><line x1="50" y1="50" x2="50" y2="10" data-nc-needle transform="rotate('+c.value+' 50 50)"/></svg><label>Angle (degrees)<input data-nc-range type="range" min="0" max="359" step="1" value="'+c.value+'"></label><label>Exact angle (degrees)<input data-nc-number type="number" min="0" max="359" step="1" value="'+c.value+'"></label><output aria-live="polite">'+c.value+'°</output>';
}
// Internal bounded fragment; no independent Core compilation or duplicate runtime.
export function controlStudyFragment(preset,input){
 const content=normalizeNativeControl(preset,input);if(!content)return null;
 return {content,fragment:'<section class="nc-study" data-native-control="'+preset+'">'+render(preset,content)+'</section>',css,script,group:'control'};
}
export function assembleNativeControlStudy(request){
 return guard(()=>{
  if(!isPlain(request))return fail([badRequest('$args','Expected native control study request')]);
  const unknown=checkKeys(request,['version','preset','mode','content'],'$args');if(unknown)return fail([unknown]);
  if(request.version!==1||!NATIVE_CONTROL_STUDIES.includes(request.preset)||!['light','dark'].includes(request.mode))return fail([badRequest('$args','Expected version 1, known preset and light/dark mode')]);
  if(isPlain(request.content)&&Object.hasOwn(request.content,'basis')){
   const {basis,...input}=request.content;if(basis!=='registered')return fail([badRequest('$args.content.basis','Unknown standalone control basis')]);
   const content=normalizeNativeControl(request.preset,input);if(!content)return fail([badRequest('$args.content','Invalid bounded control content')]);
   return assembleRegisteredControl(request,content);
  }
  const content=normalizeNativeControl(request.preset,request.content);if(!content)return fail([badRequest('$args.content','Invalid bounded control content')]);
  const base=assembleComponents({context:'dashboard',mode:request.mode,density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:[{purpose:'purpose:card.kpi',visual:'family:quiet',id:'native-control-card',content:{label:'Review progress',value:'82%',caption:'Completed checks'}}]});
  if(!base.ok)return base;
  const {fragment}=controlStudyFragment(request.preset,content);
  return attachNativeStudy(base,{fragment,css,script,request,content,before:true,metadata:{nativeControlStudy:{status:'isolated-candidate',implementation:'independent-browser-standard',preset:request.preset}}});
 });
}
