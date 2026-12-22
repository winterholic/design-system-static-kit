// Explicit, local interaction extensions on existing registered purpose families.
import {escapeHTML as e} from '../escape-html.mjs';

export function inlineEditField(c){
 if(c.inlineEdit!==undefined&&typeof c.inlineEdit!=='boolean')throw new TypeError('inlineEdit는 boolean입니다');
 if(!c.inlineEdit)return null;
 const field=c.sections?.[0]?.fields?.[0];
 if(c.action!==undefined||c.sections?.length!==1||c.sections[0].fields?.length!==1||field?.type!=='input'||(field.kind??'text')!=='text'||typeof field.value!=='string'||!field.value.trim()||field.value.length>80||Array.from(field.value).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127))throw new TypeError('inlineEdit는 action 없는 단일 텍스트 입력과 1–80자 초기값을 요구합니다');
 return field;
}
export function wrapInlineEdit(ctx,form,field){
 const edit=ctx.button('secondary',{props:{size:ctx.props.size},content:{id:ctx.uid('inline-edit'),label:'편집'}});
 return `<section data-kit-inline-edit="true"><h3>${e(ctx.content.title)}</h3><div data-kit-inline-summary><span>${e(field.label)}</span><p data-kit-inline-value>${e(field.value)}</p><div data-kit-inline-open>${edit}</div></div>${form.replace('<form ','<form hidden data-kit-inline-form ')}<p data-kit-inline-status role="status" aria-live="polite"></p></section>`;
}

export const INLINE_CSS='[data-kit-inline-edit]{display:grid;gap:var(--kit-sp-near);min-width:0}[data-kit-inline-edit] [hidden]{display:none!important}[data-kit-inline-edit] :is(h3,p){margin:0;overflow-wrap:anywhere}[data-kit-inline-summary]{display:grid;gap:var(--kit-sp-tight);min-width:0}[data-kit-inline-summary]>span,[data-kit-inline-status]{color:var(--kit-muted);font-size:var(--kit-t-small)}';
export const INLINE_RUNTIME=`;(function(){
 document.querySelectorAll('[data-kit-inline-edit="true"]').forEach(root=>{
  if(root.dataset.inlineMounted==='true')return;
  const form=root.querySelector('[data-kit-inline-form]'),summary=root.querySelector('[data-kit-inline-summary]'),open=root.querySelector('[data-kit-inline-open] button'),display=root.querySelector('[data-kit-inline-value]'),status=root.querySelector('[data-kit-inline-status]'),input=form?.querySelector('input[type=text]'),cancel=form?.querySelector('.pf-set-foot button[type=button]');
  if(!form||!summary||!open||!display||!status||!input||!cancel)return;
  root.dataset.inlineMounted='true';let value=input.value,controller=null;form.noValidate=true;input.maxLength=80;
  const reset=()=>{input.setCustomValidity('');input.removeAttribute('aria-invalid');};
  const restore=()=>{input.value=value;reset();input.dispatchEvent(new Event('input',{bubbles:true}));};
  const close=focus=>{form.hidden=true;summary.hidden=false;if(focus)open.focus();};
  const discard=focus=>{restore();status.textContent='변경을 취소했습니다.';close(focus);};
  const commit=()=>{const next=input.value.trim();if(!next||next.length>80||Array.from(next).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127)){input.setCustomValidity('1–80자를 입력하세요.');input.setAttribute('aria-invalid','true');status.textContent='1–80자를 입력하세요.';input.focus();return;}
   value=next;restore();display.textContent=value;status.textContent='이 화면에서 변경했습니다.';close(true);root.dispatchEvent(new CustomEvent('kit-inline-commit',{bubbles:true,detail:{id:input.id,value}}));};
  const mount=()=>{if(controller)return;controller=new AbortController();const opts={signal:controller.signal};
   open.addEventListener('click',()=>{restore();status.textContent='';summary.hidden=true;form.hidden=false;input.focus();input.select();},opts);
   form.addEventListener('submit',ev=>{ev.preventDefault();commit();},opts);cancel.addEventListener('click',()=>discard(true),opts);
   input.addEventListener('input',reset,opts);form.addEventListener('keydown',ev=>{if(ev.isComposing||ev.keyCode===229)return;if(ev.key==='Escape'){ev.preventDefault();discard(true);}else if(ev.key==='Enter'&&ev.target===input){ev.preventDefault();commit();}},opts);
  };
  const unmount=()=>{controller?.abort();controller=null;if(!form.hidden)discard(false);};
  window.addEventListener('pagehide',unmount);window.addEventListener('pageshow',mount);mount();
 });
})();`;

export const PANEL_CSS='@media(prefers-reduced-motion:no-preference){[data-kit-panel-transition="true"] [data-kit-panel-enter]:not([hidden]){animation:kit-panel-enter var(--kit-dur,160ms) var(--kit-ease,ease-out) both}}@keyframes kit-panel-enter{from{opacity:.72;transform:translateY(3px)}to{opacity:1;transform:none}}';
export const PANEL_RUNTIME=`;(function(){
 document.querySelectorAll('[data-kit-panel-transition="true"]').forEach(root=>{
  if(root.dataset.panelMounted==='true')return;root.dataset.panelMounted='true';
  const panels=[...root.querySelectorAll('[role=tabpanel]')],pref=matchMedia('(prefers-reduced-motion: reduce)');
  const visible=()=>panels.find(p=>!p.hidden),clear=()=>panels.forEach(p=>p.removeAttribute('data-kit-panel-enter'));
  let previous=visible(),controller=null,observer=null;
  const allowed=()=>!pref.matches&&!document.hidden&&document.documentElement.dataset.motion!=='none'&&!root.closest('[data-motion="motion:still"]');
  const reconcile=()=>{const next=visible();if(next===previous)return;previous=next;clear();if(next&&allowed())next.setAttribute('data-kit-panel-enter','');};
  const mount=()=>{if(controller)return;controller=new AbortController();const opts={signal:controller.signal};previous=visible();observer=new MutationObserver(reconcile);for(const p of panels)observer.observe(p,{attributes:true,attributeFilter:['hidden']});
   root.addEventListener('animationend',ev=>{if(ev.animationName==='kit-panel-enter')ev.target.removeAttribute('data-kit-panel-enter');},opts);
   pref.addEventListener('change',clear,opts);document.addEventListener('visibilitychange',clear,opts);};
  const unmount=()=>{observer?.disconnect();observer=null;controller?.abort();controller=null;clear();};
  window.addEventListener('pagehide',unmount);window.addEventListener('pageshow',mount);mount();
 });
})();`;

export const TILT_CSS='@media(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference){[data-kit-tilt="true"][data-kit-tilt-active]{transform:perspective(900px) rotateX(var(--kit-tilt-x,0deg)) rotateY(var(--kit-tilt-y,0deg));transition:transform 90ms ease-out}}';
export const TILT_RUNTIME=`;(function(){
 document.querySelectorAll('[data-kit-tilt="true"]').forEach(card=>{
  if(card.dataset.tiltMounted==='true')return;card.dataset.tiltMounted='true';
  const root=card.parentElement,pref=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  if(!root)return;let controller=null,frame=0,point=null;
  const allowed=()=>pref.matches&&!document.hidden&&document.documentElement.dataset.motion!=='none'&&!card.closest('[data-motion="motion:still"]');
  const reset=()=>{if(frame)cancelAnimationFrame(frame);frame=0;point=null;card.removeAttribute('data-kit-tilt-active');card.style.removeProperty('--kit-tilt-x');card.style.removeProperty('--kit-tilt-y');};
  const update=()=>{frame=0;if(!point||!allowed()){reset();return;}const r=root.getBoundingClientRect();if(!r.width||!r.height)return;const clamp=n=>Math.max(-3,Math.min(3,n));card.style.setProperty('--kit-tilt-x',clamp((.5-(point.y-r.top)/r.height)*6).toFixed(2)+'deg');card.style.setProperty('--kit-tilt-y',clamp(((point.x-r.left)/r.width-.5)*6).toFixed(2)+'deg');card.setAttribute('data-kit-tilt-active','');};
  const mount=()=>{if(controller)return;controller=new AbortController();const opts={signal:controller.signal};
   root.addEventListener('pointermove',ev=>{if(!allowed()||ev.pointerType!=='mouse')return;point={x:ev.clientX,y:ev.clientY};if(!frame)frame=requestAnimationFrame(update);},opts);
   for(const name of ['pointerleave','pointercancel','focusin'])root.addEventListener(name,reset,opts);
   pref.addEventListener('change',reset,opts);document.addEventListener('visibilitychange',reset,opts);};
  const unmount=()=>{controller?.abort();controller=null;reset();};window.addEventListener('pagehide',unmount);window.addEventListener('pageshow',mount);mount();
 });
})();`;

export const TASK_EDIT_CSS='[data-kit-task-edit] [data-work-row]{flex-wrap:wrap}[data-kit-task-edit] [data-work-row]>label{min-width:0;overflow-wrap:anywhere}[data-kit-task-edit] [data-task-moves]{display:flex;gap:var(--kit-sp-tight);margin-inline-start:auto}[data-kit-task-edit] [data-task-move]{border:1px solid var(--kit-border);border-radius:var(--kit-radius);background:var(--kit-surface);color:var(--kit-text);font:inherit;cursor:pointer}[data-kit-task-edit] [data-task-move][aria-disabled=true]{opacity:.5;cursor:default}';
export const TASK_EDIT_RUNTIME=`; (function(){
 document.querySelectorAll('[data-kit-task-edit="true"]').forEach(root=>{
  if(root.dataset.taskEditMounted==='true')return;
  const list=root.querySelector('ul'),status=root.querySelector('[data-task-edit-status]');
  if(!list||!status)return;root.dataset.taskEditMounted='true';
  const rows=()=>[...list.children].filter(row=>row.hasAttribute('data-task-id')),check=row=>row.querySelector('[data-work-task]');
  const order=()=>rows().map(row=>row.dataset.taskId);
  const emit=()=>root.dispatchEvent(new CustomEvent('kit-task-edit',{bubbles:true,detail:{order:order(),done:rows().filter(row=>check(row).checked).map(row=>row.dataset.taskId)}}));
  const bounds=()=>{const all=rows();all.forEach((row,i)=>{row.querySelector('[data-task-move="-1"]')?.setAttribute('aria-disabled',String(i===0));row.querySelector('[data-task-move="1"]')?.setAttribute('aria-disabled',String(i===all.length-1));});};
  let anchor=null,controller=null;
  const range=(target,value)=>{const all=rows(),at=all.findIndex(row=>check(row)===target),from=all.findIndex(row=>row.dataset.taskId===anchor);if(at<0)return;if(from>=0){for(let i=Math.min(at,from);i<=Math.max(at,from);i++)check(all[i]).checked=value;}else {anchor=all[at].dataset.taskId;target.checked=value;}target.dispatchEvent(new Event('change',{bubbles:true}));status.textContent='범위 선택을 변경했습니다.';};
  const click=ev=>{
   const button=ev.target.closest('[data-task-move]');
   if(button&&root.contains(button)&&root.dataset.taskReorder==='true'){
    if(button.getAttribute('aria-disabled')==='true')return;
    const row=button.closest('[data-task-id]'),all=rows(),at=all.indexOf(row),direction=Number(button.dataset.taskMove),next=all[at+direction];if(!next)return;
    if(direction<0)list.insertBefore(row,next);else list.insertBefore(next,row);
    bounds();button.focus({preventScroll:true});status.textContent=(at+direction+1)+' / '+all.length+' 위치로 이동했습니다.';emit();return;
   }
   const target=ev.target.closest('[data-work-task]');
   if(!target||!root.contains(target)||root.dataset.taskRange!=='true')return;
   if(ev.shiftKey){const all=rows(),at=all.findIndex(row=>check(row)===target),from=all.findIndex(row=>row.dataset.taskId===anchor);if(at>=0&&from>=0){for(let i=Math.min(at,from);i<=Math.max(at,from);i++)check(all[i]).checked=target.checked;status.textContent='범위 선택을 변경했습니다.';}else if(at>=0)anchor=all[at].dataset.taskId;}
   else anchor=target.closest('[data-task-id]').dataset.taskId;
  };
  const key=ev=>{if(root.dataset.taskRange!=='true'||ev.isComposing||ev.key!==' '||!ev.shiftKey||!ev.target.matches('[data-work-task]'))return;ev.preventDefault();range(ev.target,!ev.target.checked);};
  const mount=()=>{if(controller)return;controller=new AbortController();const opts={signal:controller.signal};root.addEventListener('click',click,opts);root.addEventListener('keydown',key,opts);root.addEventListener('change',ev=>{if(ev.target.matches('[data-work-task]'))emit();},opts);bounds();};
  const unmount=()=>{controller?.abort();controller=null;anchor=null;};
  window.addEventListener('pagehide',unmount);window.addEventListener('pageshow',mount);mount();
 });
})();`;

export function interactionExtensionParts(html){
 const parts=[['data-kit-inline-edit="true"',INLINE_CSS,INLINE_RUNTIME],['data-kit-panel-transition="true"',PANEL_CSS,PANEL_RUNTIME],['data-kit-tilt="true"',TILT_CSS,TILT_RUNTIME],['data-kit-task-edit="true"',TASK_EDIT_CSS,TASK_EDIT_RUNTIME]].filter(([marker])=>html.includes(marker));
 return {css:parts.map(p=>p[1]).join(''),script:parts.map(p=>p[2]).join('')};
}
