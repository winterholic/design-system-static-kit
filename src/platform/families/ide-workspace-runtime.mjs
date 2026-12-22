// Attach to existing rendered purpose nodes. No network, filesystem or evaluator.
export function attachIdeWorkspace(doc,data,{attachWorkspaceSplit,attachWorkspaceTabs}){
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
 const split=attachWorkspaceSplit(grid,{label:'탐색기 너비'});if(!split)return false;
 grid.classList.add('ide-workspace-grid');
 const state=make('p');state.setAttribute('role','status');state.className='ide-status';split.toolbar.append(state);
 const editor=make('textarea');editor.className='ide-editor';editor.maxLength=6000;editor.spellcheck=false;editor.setAttribute('aria-label','로컬 코드 초안');editor.rows=9;
 const reset=make('button','초기 초안 복원');reset.type='button';reset.className='ide-reset';
 const editLabel=make('label','로컬 코드 초안 (서버 저장 없음)');editLabel.className='ide-edit-label';editLabel.append(editor);
 const comparison=code.querySelector('.pf-diff'),tabHost=make('div'),editPanel=make('div');
 comparison.before(tabHost);tabHost.append(comparison,editPanel);editPanel.append(editLabel,reset);
 const tabs=attachWorkspaceTabs(tabHost,{id:'ide-code-view',label:'코드 보기',initial:'edit',items:[{id:'edit',label:'초안 편집',panel:editPanel},{id:'compare',label:'변경 비교',panel:comparison}]});
 if(!tabs)return false;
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
 // Reveal ancestors without synthetic clicks or moving document focus during mount.
 // The registered tree runtime owns subsequent pointer and keyboard navigation.
 const initial=nodes[data.order.indexOf(data.selected)];
 if(initial){let group=initial.closest('[role=group]');while(group){const control=group.parentElement.querySelector(':scope > [role=treeitem]');if(control){control.setAttribute('aria-expanded','true');group.hidden=false;}group=group.parentElement.closest('[role=group]');}nodes.forEach(n=>{n.tabIndex=n===initial?0:-1;});}
 tree.dataset.ideAttached='true';select(selected);return true;
}
export const IDE_WORKSPACE_CSS = '.ide-status{color:var(--kit-muted);font-size:var(--kit-t-small);overflow-wrap:anywhere;margin:var(--kit-sp-near) 0}.ide-workspace-grid>*{min-width:0}.ide-workspace-grid [data-purpose="table.diff"]{container-type:inline-size}.ide-workspace-grid .pf-tree ul{margin-inline-start:clamp(.25rem,1vw,.75rem);padding-inline-start:clamp(.25rem,1vw,.5rem)}.ide-workspace-grid .pf-tree [role=treeitem]{white-space:normal;overflow-wrap:anywhere}@container(max-width:480px){.ide-workspace-grid .pf-diff{grid-template-columns:minmax(0,1fr)}}.ide-workspace-grid [role=treeitem][aria-selected=true]{background:var(--kit-soft);font-weight:600;outline:1px solid var(--kit-border)}.ide-editor{display:block;box-sizing:border-box;width:100%;max-width:100%;min-width:0;resize:vertical;padding:var(--kit-sp-near);font:inherit;font-family:var(--kit-mono);color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);white-space:pre;overflow:auto}.ide-edit-label{display:block;font-size:var(--kit-t-small);margin-top:var(--kit-sp-item)}.ide-reset{font:inherit;font-size:var(--kit-t-small);padding:var(--kit-sp-near);margin-top:var(--kit-sp-near);color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.ide-workspace-grid :is(button,textarea):focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}[data-purpose="table.log-viewer"] tr[hidden]{display:none!important}@media(max-width:999px){.ide-reset{min-height:44px}}';
