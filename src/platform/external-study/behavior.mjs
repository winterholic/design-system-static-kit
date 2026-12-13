// Adapted from Zag.js MIT collection and dom-query utilities, pinned cb6943c3a85bd9148fadc80b589ae78d33bd8065.
// Each preset carries its own source-file evidence. No @zag-js, React, arbitrary script or asset.
// Static runtime string is intentional: identical JS bytes across Node and bundled web channels.
import {escapeHTML as e} from '../../escape-html.mjs';
export const BEHAVIOR_PRESETS=Object.freeze(["typeahead-listbox","range-selection","grid-navigation","reorder-list"]);
const CSS='.ext-behavior{box-sizing:border-box;min-width:0;max-width:44rem;margin:16px auto;padding:16px;color:var(--kit-text,CanvasText)}.ext-behavior h2{font-size:1.1rem;margin:0 0 8px}.ext-behavior p{line-height:1.5;overflow-wrap:anywhere}.ext-behavior button,.ext-behavior [role=option]{font:inherit;display:block;min-height:44px;box-sizing:border-box;text-align:left;color:inherit;background:var(--kit-surface,Canvas);border:1px solid var(--kit-border,currentColor);border-radius:6px;padding:10px;overflow-wrap:anywhere}.ext-behavior :is(button,[tabindex]):focus-visible{outline:3px solid var(--kit-focus,currentColor);outline-offset:2px}.ext-behavior [aria-selected=true],.ext-behavior [aria-pressed=true]{border:2px solid var(--kit-link,currentColor);font-weight:700}.ext-behavior [aria-disabled=true],.ext-behavior button:disabled{opacity:.55}.ext-behavior [role=listbox],.ext-behavior-list{display:grid;gap:6px;list-style:none;padding:4px;margin:8px 0}.ext-behavior-grid{display:grid;gap:6px}.ext-behavior-grid [role=row]{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ext-behavior-grid button{width:100%;min-width:0;text-align:center}.ext-behavior-reorder{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:4px}.ext-behavior-reorder>span{overflow-wrap:anywhere}.ext-behavior output{display:block;margin-top:8px;overflow-wrap:anywhere}';
const runtime=String.raw`;(()=>{
 const root=document.querySelector('[data-ext-behavior]');if(!root)return;
 const preset=root.dataset.extBehavior,out=root.querySelector('output');
 const nodes=()=>[...root.querySelectorAll('[data-ext-item]')];
 const enabled=n=>n&&!n.disabled&&n.getAttribute('aria-disabled')!=='true';
 let anchor=0,search='',last=0;
 const focus=i=>{const a=nodes();if(!enabled(a[i]))return;for(const n of a)n.tabIndex=-1;a[i].tabIndex=0;a[i].focus();};
 const selectOne=i=>{const a=nodes();if(!enabled(a[i]))return;for(const n of a)n.setAttribute('aria-selected',String(n===a[i]));out.textContent=a[i].textContent;};
 const updateRange=()=>{out.textContent=nodes().filter(n=>n.getAttribute('aria-selected')==='true').map(n=>n.textContent).join(', ')||'None';};
 const range=(from,to)=>{const a=nodes(),lo=Math.min(from,to),hi=Math.max(from,to);a.forEach((n,i)=>n.setAttribute('aria-selected',String(enabled(n)&&i>=lo&&i<=hi)));updateRange();};
 const toggle=i=>{const n=nodes()[i];if(!enabled(n))return;n.setAttribute('aria-selected',String(n.getAttribute('aria-selected')!=='true'));anchor=i;updateRange();};
 const next=(i,step,loop)=>{const a=nodes();for(let k=1;k<=a.length;k++){let j=i+step*k;if(loop)j=(j%a.length+a.length)%a.length;if(j<0||j>=a.length)return i;if(enabled(a[j]))return j;}return i;};
 const gridNext=(i,key)=>{const a=nodes(),col=i%3,row=Math.floor(i/3);if(key==='Home'||key==='End'){const indices=[row*3,row*3+1,row*3+2];if(key==='End')indices.reverse();return indices.find(j=>enabled(a[j]))??i;}if(key==='ArrowLeft'||key==='ArrowRight'){const step=key==='ArrowLeft'?-1:1;for(let j=col+step;j>=0&&j<3;j+=step)if(enabled(a[row*3+j]))return row*3+j;return i;}return next(i,key==='ArrowUp'?-3:3,false);};
 const match=(label,q)=>new Intl.Collator('en',{usage:'search',sensitivity:'base'}).compare(label.normalize('NFC').slice(0,q.length),q.normalize('NFC'))===0;
 const typeahead=(i,key,now)=>{const a=nodes();search=now-last>350?'':search;last=now;search=(search+key).slice(-40);const chars=Array.from(search),repeat=chars.length>1&&chars.every(c=>c===chars[0]),q=repeat?chars[0]:search;for(let k=1;k<=a.length;k++){const j=(i+k)%a.length;if(enabled(a[j])&&(q.length!==1||j!==i)&&match(a[j].textContent.trim(),q))return j;}return i;};
 if(preset==='reorder-list'){
  const list=root.querySelector('ol');let dragging=null;
  const refresh=(row,button)=>{const a=[...list.children];a.forEach((n,i)=>{n.querySelector('[data-ext-up]').disabled=i===0;n.querySelector('[data-ext-down]').disabled=i===a.length-1;});out.textContent=a.map(n=>n.querySelector('span').textContent).join(' → ');if(row&&button){const b=row.querySelector(button);if(b&&!b.disabled)b.focus();else row.querySelector(button==='[data-ext-up]'?'[data-ext-down]':'[data-ext-up]').focus();}};
  const move=(row,to,button)=>{const a=[...list.children],from=a.indexOf(row);if(from<0||to<0||to>=a.length||from===to)return;const remaining=a.filter(n=>n!==row);list.insertBefore(row,remaining[to]??null);refresh(row,button);};
  list.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const row=b.closest('li'),i=[...list.children].indexOf(row);move(row,i+(b.hasAttribute('data-ext-up')?-1:1),b.hasAttribute('data-ext-up')?'[data-ext-up]':'[data-ext-down]');});
  list.addEventListener('dragstart',ev=>{dragging=ev.target.closest('li');if(dragging&&ev.dataTransfer){ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',dragging.dataset.extRow);}});
  list.addEventListener('dragover',ev=>{if(dragging){ev.preventDefault();if(ev.dataTransfer)ev.dataTransfer.dropEffect='move';}});
  list.addEventListener('drop',ev=>{if(!dragging)return;ev.preventDefault();const row=ev.target.closest('li'),i=[...list.children].indexOf(row);move(dragging,i,null);dragging=null;});
  list.addEventListener('dragend',()=>{dragging=null;});refresh();return;
 }
 root.addEventListener('click',ev=>{const n=ev.target.closest('[data-ext-item]'),i=nodes().indexOf(n);if(i<0||!enabled(n))return;focus(i);if(preset==='range-selection'){if(ev.shiftKey)range(anchor,i);else toggle(i);}else if(preset==='typeahead-listbox')selectOne(i);else{nodes().forEach(x=>x.setAttribute('aria-pressed',String(x===n)));out.textContent=n.textContent;}});
 root.addEventListener('keydown',ev=>{const n=ev.target.closest('[data-ext-item]'),a=nodes(),i=a.indexOf(n);if(i<0||!enabled(n)||ev.isComposing||ev.ctrlKey||ev.metaKey||ev.altKey)return;let j=i;
 if(preset==='grid-navigation'){if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(ev.key))return;j=gridNext(i,ev.key);ev.preventDefault();focus(j);return;}
 if(ev.key==='ArrowDown')j=next(i,1,true);else if(ev.key==='ArrowUp')j=next(i,-1,true);else if(ev.key==='Home')j=a.findIndex(enabled);else if(ev.key==='End')j=a.findLastIndex(enabled);else if(ev.key===' '||ev.key==='Enter'){ev.preventDefault();if(preset==='range-selection')toggle(i);else selectOne(i);return;}else if(preset==='typeahead-listbox'&&Array.from(ev.key).length===1){j=typeahead(i,ev.key,ev.timeStamp);}else return;
 ev.preventDefault();focus(j);if(preset==='range-selection'&&ev.shiftKey)range(anchor,j);else if(preset==='typeahead-listbox')selectOne(j);
 });
 root.addEventListener('focusout',ev=>{if(!root.contains(ev.relatedTarget)){search='';last=0;}});
})();`;
const options=['Alpha','Alpine','Beta','Éditer','Export','Review'];
function listbox(multi){return '<div role="listbox" aria-label="'+(multi?'Select tasks':'Search options')+'"'+(multi?' aria-multiselectable="true"':'')+'>'+options.map((x,i)=>'<div role="option" data-ext-item tabindex="'+(i===0?'0':'-1')+'" aria-selected="'+(i===0&&!multi?'true':'false')+'"'+(i===2?' aria-disabled="true"':'')+'>'+e(x)+'</div>').join('')+'</div>';}
function grid(){return '<div class="ext-behavior-grid" role="grid" aria-label="Workspace actions">'+[0,1,2].map(row=>'<div role="row">'+[0,1,2].map(col=>{const i=row*3+col;return '<div role="gridcell"><button type="button" data-ext-item tabindex="'+(i===0?'0':'-1')+'" aria-pressed="'+(i===0?'true':'false')+'"'+(i===4?' disabled':'')+'>Cell '+(i+1)+'</button></div>';}).join('')+'</div>').join('')+'</div>';}
function reorder(){return '<ol class="ext-behavior-list">'+['Review','Implement','Verify','Publish'].map((x,i)=>'<li class="ext-behavior-reorder" data-ext-row="'+i+'" draggable="true"><span>'+x+'</span><button type="button" data-ext-up aria-label="Move '+x+' up"'+(i===0?' disabled':'')+'>↑</button><button type="button" data-ext-down aria-label="Move '+x+' down"'+(i===3?' disabled':'')+'>↓</button></li>').join('')+'</ol>';}
export function behaviorStudy(preset){
 if(!BEHAVIOR_PRESETS.includes(preset))throw new TypeError('EXT_BEHAVIOR_PRESET');
 const defs={
 'typeahead-listbox':['Typeahead listbox','Type letters to search, use arrows or Home/End. Disabled options are skipped.',listbox(false),'Alpha'],
 'range-selection':['Range selection','Use Space to toggle, Shift + arrow keys or Shift + click to select a range.',listbox(true),'None'],
 'grid-navigation':['Grid navigation','Use arrow keys to move within rows and columns. Press Enter or Space to select.',grid(),'Cell 1'],
 'reorder-list':['Reorder list','Drag rows or use the move up/down buttons. No external operation is performed.',reorder(),'Review → Implement → Verify → Publish']};
 const [title,help,html,result]=defs[preset];
 return {sourceId:'zag-'+preset,css:CSS,script:runtime,html:'<section class="ext-behavior" data-ext-behavior="'+preset+'"><h2>'+title+'</h2><p>'+help+'</p>'+html+'<output aria-live="polite">'+result+'</output></section>'};
}
