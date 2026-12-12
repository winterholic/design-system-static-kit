// Local editor, never mutates agent events, approval or selected recorded node.
export function attachWorkflowDraft(doc,initial,{normalizeWorkflowDraft,editWorkflowDraft}){
 const host=doc.querySelector('.agent-graph-section');
 if(!host||host.dataset.workflowDraft)return false;
 let draft=normalizeWorkflowDraft(initial);
 const make=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e};
 const button=text=>{const b=make('button',text);b.type='button';b.className='agent-button';return b};
 const details=make('details');details.className='workflow-draft';
 details.append(make('summary','실행 계획 초안 편집 (로컬)'));
 details.append(make('p','실행 기록과 별개의 초안입니다. 연결·이름을 편집해도 도구를 실행하거나 기록을 변경하지 않습니다.'));
 const status=make('p','초안 변경 없음');status.setAttribute('role','status');status.dataset.draftStatus='true';
 const nodes=make('ul');nodes.setAttribute('aria-label','초안 노드');
 const edges=make('ul');edges.setAttribute('aria-label','초안 연결');
 const form=make('div');form.className='workflow-draft-form';
 const field=(title,control)=>{const l=make('label',title);l.append(control);return l};
 const select=()=>make('select');
 const id=make('input');id.maxLength=48;id.placeholder='new-step';
 const name=make('input');name.maxLength=80;
 const inPort=select(),outPort=select(),from=select(),to=select(),selected=select();
 for(const s of [inPort,outPort])for(const kind of ['control','text','json','none']){const o=make('option',kind==='none'?'없음':kind);o.value=kind;s.append(o);}
 const add=button('노드 추가'),rename=button('이름 변경'),remove=button('노드 삭제'),connect=button('연결 추가'),disconnect=button('연결 해제'),reset=button('초안 초기화');
 const output=make('textarea');output.readOnly=true;output.rows=6;output.setAttribute('aria-label','초안 JSON');output.dataset.workflowDraftJson='true';
 const read=()=>{output.value=JSON.stringify(draft,null,2);};
 const fill=(s)=>{const prev=s.value;s.replaceChildren(...draft.nodes.map(n=>{const o=make('option',n.label+' ('+n.id+')');o.value=n.id;return o}));if(draft.nodes.some(n=>n.id===prev))s.value=prev;};
 function render(){
  nodes.replaceChildren(...draft.nodes.map(n=>make('li',n.label+' · '+(n.input??'없음')+' → '+(n.output??'없음'))));
  edges.replaceChildren(...(draft.edges.length?draft.edges.map(e=>make('li',e.from+' → '+e.to)):[make('li','연결 없음')]));
  for(const s of [selected,from,to])fill(s);read();
 }
 function act(operation){
  try{const next=editWorkflowDraft(draft,operation);draft=next;render();status.textContent='로컬 초안 변경 · 기록은 유지';}
  catch(e){status.textContent='변경 거부: '+e.message;}
 }
 add.addEventListener('click',()=>act({kind:'add',node:{id:id.value,label:name.value,input:inPort.value==='none'?null:inPort.value,output:outPort.value==='none'?null:outPort.value}}));
 rename.addEventListener('click',()=>act({kind:'rename',id:selected.value,label:name.value}));
 remove.addEventListener('click',()=>act({kind:'remove',id:selected.value}));
 connect.addEventListener('click',()=>act({kind:'connect',from:from.value,to:to.value}));
 disconnect.addEventListener('click',()=>act({kind:'disconnect',from:from.value,to:to.value}));
 reset.addEventListener('click',()=>{draft=normalizeWorkflowDraft(initial);render();status.textContent='초안 초기화 · 기록은 유지';});
 form.append(field('새 노드 ID',id),field('노드 이름',name),field('입력 포트',inPort),field('출력 포트',outPort),add,field('편집 노드',selected),rename,remove,field('출발 노드',from),field('도착 노드',to),connect,disconnect,reset);
 details.append(form,status,nodes,edges,field('복사 가능한 초안 JSON · 실행 기록 아님',output));host.append(details);host.dataset.workflowDraft='true';render();return true;
}
export const WORKFLOW_DRAFT_CSS='.workflow-draft{min-width:0;border-block-start:1px solid var(--kit-border);padding-block-start:var(--kit-sp-item);overflow-wrap:anywhere}.workflow-draft summary{min-height:44px;align-content:center;cursor:pointer;font-weight:600}.workflow-draft-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--kit-sp-near);margin-block:var(--kit-sp-near)}.workflow-draft label{display:grid;gap:var(--kit-sp-tight);min-width:0;font-size:max(12px,var(--kit-t-small))}.workflow-draft :is(input,select,textarea){box-sizing:border-box;min-width:0;max-width:100%;width:100%;min-height:44px;background:var(--kit-surface);color:var(--kit-text);border:1px solid var(--kit-border);border-radius:var(--kit-radius);font:inherit;padding:var(--kit-sp-near)}.workflow-draft textarea{font-family:var(--kit-mono);resize:vertical}.workflow-draft :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.workflow-draft ul{padding-inline-start:1.5em}@media(max-width:640px){.workflow-draft-form{grid-template-columns:minmax(0,1fr)}}';
