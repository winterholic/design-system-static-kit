// Opt-in extension of the registered grouped-select. No external implementation.
import {escapeHTML as e} from '../escape-html.mjs';
const SELECT='base-component:select-control';
const label=v=>typeof v==='string'&&v.trim().length>0&&v.length<=120&&!/[\x00-\x1f\x7f]/.test(v);
export function renderCascadeSelect(ctx){
 const c=ctx.content,options=c.options;
 if(c.readOnly||ctx.props.state==='readonly'||c.state==='readonly')throw new TypeError('연계 선택은 readonly를 지원하지 않습니다');
 if(!Array.isArray(options)||options.length<2||options.length>40||options.some(o=>!o||!label(o.value)||!label(o.label)||!label(o.group)||(o.disabled!==undefined&&typeof o.disabled!=='boolean')))throw new TypeError('연계 선택은 2–40개 유효한 그룹 옵션이 필요합니다');
 if(new Set(options.map(o=>o.value)).size!==options.length)throw new TypeError('연계 선택의 옵션 값은 고유해야 합니다');
 const groups=[...new Set(options.map(o=>o.group))];
 if(groups.length<2||groups.length>12)throw new RangeError('연계 선택은 2–12개 그룹이 필요합니다');
 if(c.groupLabel!==undefined&&!label(c.groupLabel))throw new TypeError('groupLabel은 비어 있지 않은 문자열입니다');
 const selected=c.value===undefined||c.value===''?null:options.find(o=>o.value===c.value&&!o.disabled);
 if(c.value!==undefined&&c.value!==''&&!selected)throw new TypeError('초기 선택값은 사용 가능한 옵션이어야 합니다');
 const group=c.groupValue??selected?.group??'';
 if(typeof group!=='string'||(group!==''&&!groups.includes(group))||(selected&&selected.group!==group))throw new TypeError('초기 그룹과 선택값이 일치해야 합니다');
 const disabled=Boolean(c.disabled||ctx.props.state==='disabled'||c.state==='disabled');
 const state=!disabled&&(ctx.props.state==='error'||c.state==='error')?'error':'ready';
 const placeholder=c.placeholder??'항목을 선택하세요';
 const render=(id,label,items,value,empty,blocked)=>ctx.base(SELECT,{props:{size:'md',mode:'single',search:'none',state:blocked?'disabled':state},content:{id:ctx.uid(id),label,options:items,...(value!==''?{value}:{}),placeholder:empty,...(c.required?{required:true}:{})}});
 const parent=render('group',c.groupLabel??'그룹',groups.map(g=>({value:g,label:g})),group,'그룹을 선택하세요',disabled);
 // Sort by the first occurrence of each group to keep the listbox groups contiguous.
 const child=render('select',c.label,groups.flatMap(g=>options.filter(o=>o.group===g)),selected?.value??'',placeholder,disabled||!options.some(o=>o.group===group&&!o.disabled));
 return `<div class="pf-native-field" data-kit-cascade="true" data-cascade-disabled="${disabled}" data-cascade-placeholder="${e(placeholder)}">${parent}${child}<output data-cascade-status aria-live="polite">${selected?e(selected.label):group?'항목을 선택하세요':'그룹을 먼저 선택하세요'}</output></div>`;
}
export const CASCADE_CSS='[data-kit-cascade]{min-width:0}[data-kit-cascade] [hidden]{display:none!important}[data-kit-cascade] output{color:var(--kit-muted);font-size:var(--kit-t-small);overflow-wrap:anywhere}';
export const CASCADE_RUNTIME=`;(function(){
 document.querySelectorAll('[data-kit-cascade="true"]').forEach(root=>{
  if(root.dataset.cascadeMounted==='true')return;
  const [parent,child]=root.querySelectorAll('.kit-select'),out=root.querySelector('[data-cascade-status]');
  if(!parent||!child||!out)return;root.dataset.cascadeMounted='true';
  const trigger=r=>r.querySelector('[role=combobox]'),hidden=r=>r.querySelector('input[type=hidden]'),opts=[...child.querySelectorAll('[role=option]')];
  const disabled=new Map(opts.map(o=>[o,o.getAttribute('aria-disabled')==='true']));
  const locked=root.dataset.cascadeDisabled==='true',empty=root.dataset.cascadePlaceholder;
  const current=()=>opts.find(o=>o.getAttribute('aria-selected')==='true'&&!o.hidden&&o.getAttribute('aria-disabled')!=='true');
  const report=()=>{const choice=current();out.textContent=choice?choice.textContent:!hidden(parent).value?'그룹을 먼저 선택하세요':!opts.some(o=>!o.hidden&&o.getAttribute('aria-disabled')!=='true')?'선택 가능한 항목이 없습니다':empty;};
  const sync=clear=>{
   const group=hidden(parent).value;
   for(const o of opts){const visible=group!==''&&o.closest('[role=group]')?.getAttribute('aria-label')===group;o.hidden=!visible;o.setAttribute('aria-disabled',String(!visible||disabled.get(o)));if(clear||!visible||disabled.get(o))o.setAttribute('aria-selected','false');if(clear)delete o.dataset.active;}
   for(const g of child.querySelectorAll('[role=group]'))g.hidden=![...g.querySelectorAll('[role=option]')].some(o=>!o.hidden);
   const selected=current(),available=opts.some(o=>!o.hidden&&o.getAttribute('aria-disabled')!=='true'),blocked=locked||!available,button=trigger(child);
   hidden(child).value=selected?.dataset.value??'';hidden(child).disabled=blocked;hidden(parent).disabled=locked;
   button.textContent=selected?.textContent??empty;button.disabled=blocked;button.setAttribute('aria-disabled',String(blocked));
   if(clear||blocked){child.querySelector('.kit-select-menu').hidden=true;button.setAttribute('aria-expanded','false');button.removeAttribute('aria-activedescendant');child.dataset.state=blocked?'disabled':'idle';}
   else if(child.dataset.state==='disabled')child.dataset.state='idle';
   report();
  };
  const initialGroup=hidden(parent).value,initialValue=hidden(child).value;
  const parentOptions=[...parent.querySelectorAll('[role=option]')],parentPlaceholder=initialGroup?'그룹을 선택하세요':trigger(parent).textContent;
  const closeMenu=r=>{r.querySelector('.kit-select-menu').hidden=true;const button=trigger(r);button.setAttribute('aria-expanded','false');button.removeAttribute('aria-activedescendant');r.querySelectorAll('[data-active]').forEach(o=>delete o.dataset.active);r.dataset.state=button.disabled?'disabled':'idle';};
  let previous=initialGroup,controller=null;
  const restoreInitial=()=>{if(!controller)return;hidden(parent).value=initialGroup;for(const o of parentOptions)o.setAttribute('aria-selected',String(o.dataset.value===initialGroup));trigger(parent).textContent=parentOptions.find(o=>o.dataset.value===initialGroup)?.textContent??parentPlaceholder;for(const o of opts)o.setAttribute('aria-selected',String(o.dataset.value===initialValue));previous=initialGroup;closeMenu(parent);closeMenu(child);sync(false);};
  const reconcile=()=>{const next=hidden(parent).value,changed=previous!==next;previous=next;sync(changed);};
  const mount=()=>{if(controller)return;controller=new AbortController();const options={signal:controller.signal};parent.addEventListener('click',ev=>{if(ev.target.closest('[role=option]'))reconcile();},options);child.addEventListener('click',ev=>{if(ev.target.closest('[role=option]'))report();},options);root.closest('form')?.addEventListener('reset',ev=>{const mounted=controller;queueMicrotask(()=>{if(!ev.defaultPrevented&&controller===mounted)restoreInitial();});},options);reconcile();};
  const unmount=()=>{controller?.abort();controller=null;};
  window.addEventListener('pagehide',unmount);window.addEventListener('pageshow',mount);mount();
 });
})();`;
export const cascadeSelectParts=html=>html.includes('data-kit-cascade="true"')?{css:CASCADE_CSS,script:CASCADE_RUNTIME}:{css:'',script:''};
