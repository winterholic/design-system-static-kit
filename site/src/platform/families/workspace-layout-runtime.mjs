// EXP-02C: internal workspace layout primitives. DOM-only, scoped and reusable.
export function attachWorkspaceSplit(grid,{label='패널 너비',min=22,max=42,initial=30,step=2}={}){
 if(!grid||grid.children.length!==2||grid.dataset.workspaceSplit||typeof label!=='string'||!label.trim()||![min,max,initial,step].every(Number.isSafeInteger)||min<15||max>70||min>=max||initial<min||initial>max||step<1||(initial-min)%step||(max-min)%step)return null;
 const doc=grid.ownerDocument,toolbar=doc.createElement('div'),wrapper=doc.createElement('label'),range=doc.createElement('input');
 toolbar.className='workspace-split-tools';wrapper.textContent=label;range.type='range';range.min=String(min);range.max=String(max);range.step=String(step);range.value=String(initial);range.setAttribute('aria-label',label);wrapper.append(range);toolbar.append(wrapper);
 grid.before(toolbar);grid.classList.add('workspace-split');grid.dataset.workspaceSplit='true';
 const update=()=>{const value=Number(range.value);if(Number.isSafeInteger(value)&&value>=min&&value<=max){grid.style.setProperty('--workspace-split',value+'%');range.setAttribute('aria-valuetext',value+'%');}};
 range.addEventListener('input',update);update();
 // The actual work area can be narrow inside a sidebar or comparison board,
 // even on a large display. Keep the chosen split ratio for later expansion.
 const measure=()=>{const width=grid.clientWidth;const stacked=width<640;
  grid.dataset.workspaceStacked=String(stacked);toolbar.dataset.workspaceStacked=String(stacked);
 };
 measure();
 if(typeof doc.defaultView?.ResizeObserver==='function'){
  const observer=new doc.defaultView.ResizeObserver(measure);observer.observe(grid);
 }
 return {toolbar,range};
}
export function attachWorkspaceTabs(host,{id,label,items,initial}){
 if(!host||host.dataset.workspaceTabs||!/^[a-z][a-z0-9-]{0,47}$/.test(id)||typeof label!=='string'||!label.trim()||!Array.isArray(items)||items.length<2||items.length>8)return null;
 const doc=host.ownerDocument,ids=new Set(),panels=new Set();
 for(const item of items){
  if(!item||!/^[a-z][a-z0-9-]{0,47}$/.test(item.id)||ids.has(item.id)||typeof item.label!=='string'||!item.label.trim()||!item.panel||item.panel.parentElement!==host||panels.has(item.panel)||doc.getElementById(id+'-tab-'+item.id)||doc.getElementById(id+'-panel-'+item.id))return null;
  ids.add(item.id);panels.add(item.panel);
 }
 if(!ids.has(initial))return null;
 const list=doc.createElement('div');list.className='workspace-tabs';list.setAttribute('role','tablist');list.setAttribute('aria-label',label);
 const buttons=items.map(item=>{
  const button=doc.createElement('button');button.type='button';button.id=id+'-tab-'+item.id;button.setAttribute('role','tab');button.setAttribute('aria-controls',id+'-panel-'+item.id);button.textContent=item.label;
  item.panel.id=id+'-panel-'+item.id;item.panel.setAttribute('role','tabpanel');item.panel.setAttribute('aria-labelledby',button.id);if(!item.panel.hasAttribute('tabindex'))item.panel.tabIndex=0;item.panel.classList.add('workspace-tab-panel');list.append(button);return button;
 });
 host.prepend(list);host.dataset.workspaceTabs='true';let selected=initial;
 function select(key,focus=false){
  if(!ids.has(key))return false;selected=key;
  items.forEach((item,i)=>{const active=item.id===key;buttons[i].setAttribute('aria-selected',String(active));buttons[i].tabIndex=active?0:-1;item.panel.hidden=!active;if(active&&focus)buttons[i].focus()});return true;
 }
 buttons.forEach((button,i)=>{
  button.addEventListener('click',()=>select(items[i].id));
  button.addEventListener('keydown',ev=>{
   if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.isComposing)return;
   const next=ev.key==='ArrowRight'?(i+1)%items.length:ev.key==='ArrowLeft'?(i+items.length-1)%items.length:ev.key==='Home'?0:ev.key==='End'?items.length-1:-1;
   if(next>=0){ev.preventDefault();select(items[next].id,true);}
  });
 });
 select(initial);return {select,get selected(){return selected}};
}
export const WORKSPACE_LAYOUT_CSS='.workspace-split-tools{display:flex;align-items:center;justify-content:space-between;gap:var(--kit-sp-near);flex-wrap:wrap;min-width:0}.workspace-split-tools label{display:flex;gap:var(--kit-sp-near);align-items:center;font-size:var(--kit-t-small);color:var(--kit-muted)}.workspace-split-tools input{accent-color:var(--kit-action);max-width:12rem;min-height:32px}.workspace-split>*{min-width:0;max-width:100%;grid-column:auto!important;grid-row:auto!important}.workspace-split[data-workspace-stacked=true]{grid-template-columns:minmax(0,1fr)!important}.workspace-split-tools[data-workspace-stacked=true] label{display:none}.workspace-tabs{display:flex;gap:var(--kit-sp-tight);border-bottom:1px solid var(--kit-border);margin-bottom:var(--kit-sp-near);flex-wrap:wrap}.workspace-tabs button{min-width:0;max-width:100%;overflow-wrap:anywhere;font:inherit;color:var(--kit-muted);background:transparent;border:0;border-bottom:2px solid transparent;padding:var(--kit-sp-near);min-height:36px;cursor:pointer}.workspace-tabs button[aria-selected=true]{color:var(--kit-text);border-bottom-color:var(--kit-action);font-weight:600}.workspace-tabs button:focus-visible,.workspace-split-tools input:focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.workspace-tab-panel[hidden]{display:none!important}.workspace-tab-panel{min-width:0}@media(min-width:1000px){.workspace-split{grid-template-columns:minmax(0,var(--workspace-split)) minmax(0,1fr)!important}}@media(max-width:999px){.workspace-split-tools label{display:none}.workspace-split{grid-template-columns:minmax(0,1fr)!important}.workspace-tabs button{min-height:44px}}';
