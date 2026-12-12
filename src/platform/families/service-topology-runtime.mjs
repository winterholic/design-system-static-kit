export function attachServiceTopology(doc,data,plan){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];
 if(panels.length!==2||panels.some(p=>p.dataset.topologyAttached))return false;
 const [graph,detail]=panels.map(p=>p.querySelector('.pf-inspector'));
 if(!graph||!detail)return false;
 const make=(tag,value,cls)=>{const n=doc.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;};
 const svg=(tag,attrs)=>{const el=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
 const labels={healthy:'정상',degraded:'성능 저하',down:'장애',unknown:'관측 없음'},services=new Map(data.services.map(s=>[s.id,s]));
 const region=make('div',undefined,'topology-scroll');region.setAttribute('role','region');region.setAttribute('aria-label','서비스 의존 그래프');region.setAttribute('data-layout-scroll','');region.tabIndex=0;
 const stage=make('div',undefined,'topology-stage');stage.style.setProperty('--topology-cols',String(plan.columns));stage.style.setProperty('--topology-rows',String(plan.rows));
 const edges=svg('svg',{'aria-hidden':'true',focusable:'false',class:'topology-edges'});
 const list=make('ol',undefined,'topology-groups');list.setAttribute('aria-label','서비스 연결 그룹');
 stage.append(edges,list);region.append(stage);
 const wrap=make('div',undefined,'topology-graph');wrap.append(make('p','화살표는 호출 방향입니다. 그룹 내 순환 연결 및 미확인 연결은 상세 목록에서 확인하세요.','topology-note'),region);
 const info=make('section',undefined,'topology-inspector');info.setAttribute('aria-label','선택 서비스 상세');
 const title=make('h4'),state=make('p');state.setAttribute('role','status');
 const note=make('p'),facts=make('dl'),links=make('ul');links.setAttribute('aria-label','전체 연결 기록');
 info.append(title,state,note,facts,make('h4','전체 연결 기록'),links);
 if(!data.links.length)links.append(make('li','연결 기록 없음'));
 for(const e of data.links)links.append(make('li',services.get(e.from).label+' → '+services.get(e.to).label+' · '+(e.status==='observed'?'관측':'미확인')));
 const groups=new Map(),buttons=new Map(),owner=new Map();let selected;
 for(const g of plan.groups){
  const item=make('li',undefined,'topology-group');item.dataset.groupId=g.id;item.style.gridColumn=String(g.depth+1);item.style.gridRow=String(g.row+1);
  if(g.cyclic)item.append(make('strong',g.confirmed?'순환 연결 그룹':'미확인 포함 순환 그룹','topology-cycle'));
  for(const id of g.members){
   const s=services.get(id),button=make('button',undefined,'topology-node');button.type='button';button.dataset.serviceId=id;button.dataset.serviceStatus=s.status;
   button.append(make('strong',s.label),make('span',labels[s.status],'topology-note'));
   button.addEventListener('click',()=>select(id));item.append(button);buttons.set(id,button);owner.set(id,g.id);
  }
  groups.set(g.id,item);list.append(item);
 }
 function draw(){
  const base=stage.getBoundingClientRect();if(!base.width||!base.height)return;
  edges.setAttribute('viewBox','0 0 '+base.width+' '+base.height);edges.replaceChildren();
  for(const e of plan.edges){
   const a=groups.get(e.from).getBoundingClientRect(),b=groups.get(e.to).getBoundingClientRect();
   const x=a.right-base.left,y=a.top+a.height/2-base.top,x2=b.left-base.left,y2=b.top+b.height/2-base.top,mid=(x+x2)/2;
   const actual=data.links.filter(l=>owner.get(l.from)===e.from&&owner.get(l.to)===e.to);
   const unknown=actual.every(l=>l.status==='unknown'),active=actual.some(l=>l.from===selected||l.to===selected);
   const cls='topology-edge'+(unknown?' is-unknown':'')+(active?' is-selected':'');
   edges.append(svg('path',{class:cls,fill:'none',d:'M '+x+' '+y+' H '+mid+' V '+y2+' H '+x2,'data-group-from':e.from,'data-group-to':e.to}),svg('path',{class:cls,fill:'none',d:'M '+(x2-6)+' '+(y2-4)+' L '+x2+' '+y2+' L '+(x2-6)+' '+(y2+4)}));
  }
 }
 function select(id){
  selected=id;const s=services.get(id);title.textContent=s.label;state.textContent='관측 상태: '+labels[s.status];note.textContent=s.note;
  const display=(records,key)=>records.map(e=>services.get(e[key]).label+' ('+(e.status==='observed'?'관측':'미확인')+')').join(', ')||'연결 기록 없음';
  const fields=[['호출하는 서비스',display(data.links.filter(e=>e.from===id),'to')],['이 서비스를 호출하는 곳',display(data.links.filter(e=>e.to===id),'from')],['순환 그룹',(g=>g.cyclic?(g.confirmed?'관측됨':'미확인 포함'):'없음')(plan.groups.find(g=>g.id===owner.get(id)))]];
  facts.replaceChildren(...fields.flatMap(([k,v])=>[make('dt',k),make('dd',v)]));
  for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(key===id));draw();
 }
 graph.replaceWith(wrap);detail.replaceWith(info);panels.forEach(p=>p.dataset.topologyAttached='true');
 if(typeof ResizeObserver==='function')new ResizeObserver(draw).observe(stage);
 select(data.services[0].id);return true;
}
export const SERVICE_TOPOLOGY_CSS='.topology-graph,.topology-inspector{display:grid;gap:var(--kit-sp-near);min-width:0}.topology-scroll{min-width:0;max-width:100%;overflow:auto;padding:var(--kit-sp-near);border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.topology-stage{position:relative;min-width:calc(var(--topology-cols) * 11rem + (var(--topology-cols) - 1) * 2rem)}.topology-groups{position:relative;display:grid;grid-template-columns:repeat(var(--topology-cols),minmax(11rem,1fr));grid-template-rows:repeat(var(--topology-rows),minmax(5rem,auto));gap:var(--kit-sp-item) 2rem;list-style:none;margin:0;padding:0;align-items:center}.topology-group{display:grid;gap:var(--kit-sp-tight);min-width:0;padding:var(--kit-sp-tight);border:1px solid var(--kit-border);border-radius:var(--kit-radius);background:var(--kit-sunken)}.topology-node{display:grid;gap:var(--kit-sp-tight);min-height:44px;text-align:start;min-width:0;padding:var(--kit-sp-near);font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);overflow-wrap:anywhere;cursor:pointer}.topology-node[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.topology-note,.topology-cycle{font-size:max(14px,var(--kit-t-small));overflow-wrap:anywhere}.topology-note{color:var(--kit-muted)}.topology-edges{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.topology-edge{stroke:var(--kit-muted);stroke-width:1.5}.topology-edge.is-unknown{stroke-dasharray:4 3}.topology-edge.is-selected{stroke:var(--kit-action);stroke-width:2.5}.topology-inspector dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:var(--kit-sp-near);margin:0}.topology-inspector dd{margin:0;overflow-wrap:anywhere}.topology-inspector ul{padding-inline-start:1.5em;overflow-wrap:anywhere}.topology-inspector h4{margin:0;font-size:max(16px,var(--kit-t-sub))}.topology-node:focus-visible,.topology-scroll:focus-visible{outline:2px solid var(--kit-focus);outline-offset:-2px}@media(max-width:640px){.topology-stage{min-width:0}.topology-groups{grid-template-columns:minmax(0,1fr);grid-template-rows:none;gap:var(--kit-sp-near)}.topology-group{grid-column:1!important;grid-row:auto!important}.topology-edges{display:none}.topology-inspector dl{grid-template-columns:1fr}.topology-inspector dt{font-weight:600}}';
