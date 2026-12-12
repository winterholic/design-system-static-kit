// Attach to existing rendered purpose nodes. No network, filesystem or evaluator.
export function attachIdeWorkspace(doc,data){
 const tree=doc.querySelector('[data-purpose="table.tree"]'),code=doc.querySelector('[data-purpose="table.diff"]'),log=doc.querySelector('[data-purpose="table.log-viewer"]');
 if(!tree||!code||tree.dataset.ideAttached)return false;
 const nodes=[...tree.querySelectorAll('[role=treeitem]')],heading=code.querySelector('h3'),sections=code.querySelectorAll('.pf-diff section'),grid=tree.parentElement;
 if(nodes.length!==data.order.length||sections.length!==2||!heading||grid!==code.parentElement||!grid)return false;
 if(nodes.some((n,i)=>Boolean(n.hasAttribute('aria-expanded'))!==(data.order[i]===null)))return false;
 const before=sections[0].querySelector('ol'),after=sections[1].querySelector('ol');
 const rows=log?[...log.querySelectorAll('tbody tr[data-row]')]:[];
 if(!before||!after||rows.length!==data.logs.length)return false;
 const files=new Map(data.files.map(f=>[f.id,f])),drafts=new Map(data.files.map(f=>[f.id,f.after]));
 const make=(tag,txt)=>{const e=doc.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
 const tool=make('div');tool.className='ide-tools';
 const label=make('label','탐색기 너비');const range=make('input');range.type='range';range.min='22';range.max='42';range.step='2';range.value='30';range.setAttribute('aria-label','탐색기 너비');label.append(range);tool.append(label);
 const state=make('p');state.setAttribute('role','status');state.className='ide-status';tool.append(state);
 grid.before(tool);grid.classList.add('ide-workspace-grid');grid.style.setProperty('--ide-split','30%');
 range.addEventListener('input',()=>grid.style.setProperty('--ide-split',range.value+'%'));
 const editor=make('textarea');editor.className='ide-editor';editor.maxLength=6000;editor.spellcheck=false;editor.setAttribute('aria-label','로컬 코드 초안');editor.rows=9;
 const reset=make('button','초기 초안 복원');reset.type='button';reset.className='ide-reset';
 const editLabel=make('label','로컬 코드 초안 (서버 저장 없음)');editLabel.className='ide-edit-label';editLabel.append(editor);sections[1].append(editLabel,reset);
 const logNote=make('p');logNote.className='ide-status';logNote.setAttribute('role','status');if(log)log.prepend(logNote);else grid.after(logNote);
 let selected=data.selected;
 const draw=(list,source,kind)=>{list.replaceChildren(...source.split('\n').map(line=>{const li=make('li',line||'\u00a0');li.dataset.change=kind;return li}))};
 const announce=()=>{const f=files.get(selected);state.textContent=f.path+' · '+(drafts.get(selected)===f.after?'초기 초안':'로컬 수정')+' · 로컬 수정 '+data.files.filter(f=>drafts.get(f.id)!==f.after).length+'개';};
 function select(id){
  if(!files.has(id))return;
  selected=id;const f=files.get(id);heading.textContent=f.path;
  draw(before,f.before,'removed');draw(after,drafts.get(id),'added');editor.value=drafts.get(id);
  nodes.forEach((n,i)=>{if(data.order[i]!==null)n.setAttribute('aria-selected',String(data.order[i]===id))});
  let count=0;rows.forEach(row=>{const l=data.logs[Number(row.dataset.row)];const show=l?.fileId===id;row.hidden=!show;if(show)count++});
  logNote.textContent=count?'선택 파일의 기록된 진단 '+count+'건 · 현재 초안의 빌드 결과가 아님':'선택 파일에 기록된 진단 없음';
  announce();
 }
 nodes.forEach((n,i)=>{const id=data.order[i];if(id!==null)n.addEventListener('click',()=>select(id))});
 editor.addEventListener('input',()=>{drafts.set(selected,editor.value);draw(after,editor.value,'added');announce()});
 reset.addEventListener('click',()=>{drafts.set(selected,files.get(selected).after);select(selected);editor.focus()});
 // Reveal the initial selection, using the existing tree click runtime.
 const initial=nodes[data.order.indexOf(data.selected)];
 if(initial){let group=initial.closest('[role=group]');while(group){const control=group.parentElement.querySelector(':scope > [role=treeitem]');if(control&&group.hidden)control.click();group=group.parentElement.closest('[role=group]');}}
 tree.dataset.ideAttached='true';select(selected);return true;
}
export const IDE_WORKSPACE_CSS = '.ide-tools{display:flex;align-items:center;justify-content:space-between;gap:var(--kit-sp-near);flex-wrap:wrap;min-width:0}.ide-tools label{display:flex;gap:var(--kit-sp-near);align-items:center;font-size:var(--kit-t-small);color:var(--kit-muted)}.ide-tools input{accent-color:var(--kit-action);max-width:12rem;min-height:32px}.ide-status{color:var(--kit-muted);font-size:var(--kit-t-small);overflow-wrap:anywhere;margin:var(--kit-sp-near) 0}.ide-workspace-grid>*{min-width:0}.ide-workspace-grid [role=treeitem][aria-selected=true]{background:var(--kit-soft);font-weight:600;outline:1px solid var(--kit-border)}.ide-editor{display:block;box-sizing:border-box;width:100%;min-width:0;resize:vertical;padding:var(--kit-sp-near);font:inherit;font-family:var(--kit-mono);color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);white-space:pre;overflow:auto}.ide-edit-label{display:block;font-size:var(--kit-t-small);margin-top:var(--kit-sp-item)}.ide-reset{font:inherit;font-size:var(--kit-t-small);padding:var(--kit-sp-near);margin-top:var(--kit-sp-near);color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.ide-workspace-grid :is(button,textarea):focus-visible,.ide-tools input:focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}[data-purpose="table.log-viewer"] tr[hidden]{display:none!important}@media(min-width:1000px){.ide-workspace-grid{grid-template-columns:minmax(0,var(--ide-split)) minmax(0,1fr)!important}}@media(max-width:999px){.ide-tools label{display:none}.ide-workspace-grid{grid-template-columns:minmax(0,1fr)!important}.ide-reset{min-height:44px}}';
