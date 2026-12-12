// DOM only. Graph buttons are the keyboard alternative; SVG is decorative.
export function attachAgentGraph(doc,data,plan){
 const host=doc.querySelector('.agent-evidence'),steps=doc.querySelector('.agent-steps');
 if(!host||!steps||host.dataset.agentGraph||plan.nodes.length!==data.steps.length)return false;
 const items=new Map([...steps.querySelectorAll('[data-step-id]')].map(e=>[e.dataset.stepId,e]));
 const byId=new Map(data.steps.map(s=>[s.id,s]));
 if(plan.nodes.some(n=>!items.has(n.id)||!byId.has(n.id)))return false;
 const label={pending:'대기',awaiting:'승인 대기',approved:'승인됨 · 실행 전',running:'실행 중',completed:'완료',failed:'실패',rejected:'거부',cancelled:'취소'};
 const make=(tag,value,cls)=>{const n=doc.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n};
 const svg=(tag,attrs)=>{const e=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
 const section=make('section',undefined,'agent-graph-section');section.append(make('h4','실행 의존 관계'));
 section.append(make('p','노드를 선택하여 실제 기록과 선행·후속 관계를 확인합니다. 연결선은 실행 성공을 뜻하지 않습니다.','agent-muted'));
 const region=make('div',undefined,'agent-graph-scroll');region.setAttribute('role','region');region.setAttribute('aria-label','실행 그래프');region.tabIndex=0;region.setAttribute('data-layout-scroll','');
 const stage=make('div',undefined,'agent-graph-stage');stage.style.setProperty('--agent-cols',String(plan.columns));stage.style.setProperty('--agent-rows',String(plan.rows));region.append(stage);
 const lines=svg('svg',{'aria-hidden':'true',focusable:'false',class:'agent-graph-edges'});stage.append(lines);
 const list=make('ol',undefined,'agent-graph-nodes');list.setAttribute('aria-label','실행 그래프 노드');stage.append(list);
 const inspect=make('section',undefined,'agent-node-inspector');inspect.setAttribute('aria-label','선택 노드 상세');
 const heading=make('h4','선택 노드');const state=make('p',undefined,'agent-muted');state.setAttribute('role','status');
 const facts=make('dl',undefined,'agent-node-facts'),jump=make('button','단계 기록으로 이동','agent-button');jump.type='button';inspect.append(heading,state,facts,jump);
 section.append(region,inspect);host.prepend(section);
 const buttons=new Map();let selected;
 function select(id){
  const step=byId.get(id);if(!step)return;
  selected=id;heading.textContent=step.label;state.textContent='기록된 상태: '+label[step.state];
  const upstream=step.dependsOn.map(d=>byId.get(d).label);
  const downstream=plan.edges.filter(e=>e.from===id).map(e=>byId.get(e.to).label);
  const rows=[['선행 단계',upstream.join(', ')||'없음'],['후속 단계',downstream.join(', ')||'없음'],['승인 필요',step.approval?'예':'아니요'],['기록된 이벤트',String(data.events.filter(e=>e.stepId===id).length)+'건']];
  facts.replaceChildren(...rows.flatMap(([k,v])=>[make('dt',k),make('dd',v)]));
  for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(key===id));
  for(const [key,item] of items)item.dataset.graphSelected=String(key===id);
  draw();
 }
 for(const n of plan.nodes){
  const s=byId.get(n.id),li=make('li');li.style.gridColumn=String(n.depth+1);li.style.gridRow=String(n.row+1);
  const button=make('button',undefined,'agent-node');button.type='button';button.dataset.nodeId=s.id;button.dataset.nodeState=s.state;
  button.append(make('strong',s.label),make('span',label[s.state],'agent-state'));
  button.append(make('span',s.dependsOn.length?'선행: '+s.dependsOn.map(d=>byId.get(d).label).join(', '):'시작 단계','agent-muted'));
  button.addEventListener('click',()=>select(s.id));li.append(button);list.append(li);buttons.set(s.id,button);
 }
 function draw(){
  const base=stage.getBoundingClientRect();if(!base.width||!base.height)return;
  lines.setAttribute('viewBox','0 0 '+base.width+' '+base.height);
  lines.replaceChildren();
  for(const e of plan.edges){
   const a=buttons.get(e.from).getBoundingClientRect(),b=buttons.get(e.to).getBoundingClientRect();
   const x1=a.right-base.left,y1=a.top+a.height/2-base.top,x2=b.left-base.left,y2=b.top+b.height/2-base.top,mid=(x1+x2)/2;
   const path=svg('path',{d:'M '+x1+' '+y1+' H '+mid+' V '+y2+' H '+x2,fill:'none',class:'agent-graph-edge'+(e.from===selected||e.to===selected?' is-selected':''),'data-edge-from':e.from,'data-edge-to':e.to});
   const arrow=svg('path',{d:'M '+(x2-6)+' '+(y2-4)+' L '+x2+' '+y2+' L '+(x2-6)+' '+(y2+4),fill:'none',class:'agent-graph-edge'+(e.from===selected||e.to===selected?' is-selected':'')});lines.append(path,arrow);
  }
 }
 jump.addEventListener('click',()=>{const target=items.get(selected);if(!target)return;const disclosure=target.querySelector('details');if(disclosure)disclosure.open=true;target.tabIndex=-1;target.focus();});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(draw):null;if(observer)observer.observe(stage);else doc.defaultView?.addEventListener('resize',draw);
 host.dataset.agentGraph='true';select(plan.nodes[0].id);return true;
}
export const AGENT_GRAPH_CSS='.agent-graph-section,.agent-node-inspector{display:grid;gap:var(--kit-sp-near);min-width:0}.agent-graph-scroll{max-width:100%;min-width:0;overflow:auto;border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-near)}.agent-graph-stage{position:relative;min-width:calc(var(--agent-cols) * 12rem + (var(--agent-cols) - 1) * 2rem)}.agent-graph-nodes{position:relative;display:grid;grid-template-columns:repeat(var(--agent-cols),minmax(12rem,1fr));grid-template-rows:repeat(var(--agent-rows),minmax(5.5rem,auto));gap:var(--kit-sp-item) 2rem;list-style:none;margin:0;padding:0}.agent-graph-nodes li{min-width:0}.agent-node{display:grid;align-content:start;gap:var(--kit-sp-tight);width:100%;height:100%;min-height:44px;text-align:start;overflow-wrap:anywhere;font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-near);cursor:pointer}.agent-node[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.agent-graph-edges{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}.agent-graph-edge{stroke:var(--kit-muted);stroke-width:1.5}.agent-graph-edge.is-selected{stroke:var(--kit-action);stroke-width:2.5}.agent-node-facts{display:grid;grid-template-columns:minmax(5rem,.5fr) minmax(0,1fr);gap:var(--kit-sp-tight) var(--kit-sp-near);margin:0}.agent-node-facts dt{color:var(--kit-muted)}.agent-node-facts dd{margin:0;overflow-wrap:anywhere}.agent-node-inspector{border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-near)}.agent-step[data-graph-selected=true]{border-inline-start-color:var(--kit-action)}.agent-step:focus,.agent-graph-scroll:focus-visible,.agent-node:focus-visible{outline:2px solid var(--kit-focus);outline-offset:-2px}@media(max-width:640px){.agent-graph-stage{min-width:0}.agent-graph-nodes{grid-template-columns:minmax(0,1fr);grid-template-rows:none;gap:var(--kit-sp-near)}.agent-graph-nodes li{grid-column:1!important;grid-row:auto!important}.agent-graph-edges{display:none}.agent-node-facts{grid-template-columns:minmax(0,1fr)}.agent-node-facts dt{font-weight:600}}';
