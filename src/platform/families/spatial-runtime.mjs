export function attachSpatial(doc,plan,api){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];
 if(panels.length!==2||panels.some(p=>p.dataset.spatialAttached))return false;
 const [first,second]=panels.map(p=>p.querySelector('.pf-inspector'));if(!first||!second)return false;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const svg=(tag,attrs)=>{const e=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
 const byId=new Map(plan.points.map(p=>[p.id,p])),controls=new Map(),selection=[];let selected=selection;
 const wrap=make('div',undefined,'spatial-view');wrap.dataset.kind=plan.kind;
 wrap.append(make('p',plan.kind==='seat'?'정면 기준 좌석 격자 · 실제 예약 없음':plan.kind==='facility'?'합성 시설 격자 · 기록된 상태만 표시, 실제 제어 없음':'합성 위치 격자 · 실제 지도·거리·경로 계산 없음','spatial-note'));
 const region=make('div',undefined,'spatial-scroll');region.setAttribute('role','region');region.setAttribute('aria-label',plan.kind==='seat'?'좌석 배치도':plan.kind==='facility'?'시설 배치도':'위치 배치도');region.setAttribute('data-layout-scroll','');region.tabIndex=0;
 const stage=make('div',undefined,'spatial-stage');stage.style.setProperty('--spatial-cols',String(plan.width));stage.style.setProperty('--spatial-rows',String(plan.height));stage.style.minWidth=(plan.width*56)+'px';stage.style.aspectRatio=plan.width+'/'+plan.height;
 if(plan.kind==='seat')wrap.append(make('p','무대 방향','spatial-stage-label'));
 const lines=svg('svg',{viewBox:'0 0 '+plan.width+' '+plan.height,preserveAspectRatio:'none','aria-hidden':'true',focusable:'false',class:'spatial-lines'});
 for(const route of plan.routes){const path=svg('polyline',{points:route.coordinates.map(p=>p.join(',')).join(' '),fill:'none','vector-effect':'non-scaling-stroke','data-route-id':route.id,class:'spatial-route'+(route.status==='unknown'?' is-unknown':'')});lines.append(path);}
 stage.append(lines);
 const list=make('ul',undefined,'spatial-list');list.setAttribute('aria-label','전체 항목 목록');
 const detail=make('section',undefined,'spatial-detail');detail.setAttribute('aria-label','선택 상세');
 const title=make('h4','선택 없음'),status=make('p','선택된 항목 없음');status.setAttribute('role','status');
 const facts=make('dl'),tray=make('ul');tray.setAttribute('aria-label','선택한 항목');
 const routeList=make('ul');routeList.setAttribute('aria-label','경로 기록');
 const message=make('p','');message.setAttribute('role','status');message.dataset.spatialMessage='true';
 const filter=make('input');filter.type='checkbox';const filterLabel=make('label','접근 가능 좌석만 표시');filterLabel.prepend(filter);
 if(plan.kind==='seat')wrap.append(filterLabel);
 const stateFilter=make('select'),stateLabel=make('label','설비 상태 필터');
 for(const [value,label] of [['all','전체'],['healthy','정상'],['warning','경고'],['fault','장애'],['unknown','관측 없음']]){
  const option=make('option',label);option.value=value;stateFilter.append(option);
 }
 stateLabel.append(stateFilter);if(plan.kind==='facility')wrap.append(stateLabel);
 const visible=p=>(!filter.checked||p.accessible===true)&&(plan.kind!=='facility'||stateFilter.value==='all'||p.status===stateFilter.value);
 const count=make('p','');count.setAttribute('role','status');count.className='spatial-note';wrap.append(count);
 const mapToggle=make('button','배치도 표시','spatial-map-toggle');mapToggle.type='button';mapToggle.setAttribute('aria-expanded','false');mapToggle.addEventListener('click',()=>{const open=mapToggle.getAttribute('aria-expanded')!=='true';mapToggle.setAttribute('aria-expanded',String(open));mapToggle.textContent=open?'배치도 접기':'배치도 표시';region.dataset.mobileExpanded=String(open);});
 function addButton(p,inMap){
  const button=make('button',undefined,inMap?'spatial-point':'spatial-list-button');button.type='button';button.dataset.pointId=p.id;button.dataset.pointStatus=p.status;
  const unavailable=plan.kind==='seat'&&p.status!=='available';
  button.disabled=unavailable;button.setAttribute('aria-label',p.label+' · '+p.statusLabel+(p.accessible===true?' · 접근 가능':''));
  button.title=p.label+' · '+p.statusLabel;
  const compact=plan.kind==='seat'?p.statusLabel:({healthy:'정상',warning:'경고',fault:'장애',unknown:'미수집',open:'운영',closed:'종료'}[p.status]??p.statusLabel);
  button.append(make('strong',inMap&&plan.kind!=='seat'?String(plan.points.indexOf(p)+1):p.label),make('span',inMap?compact:p.statusLabel+(p.accessible===true?' · 접근 가능':'')));
  if(inMap&&p.accessible===true)button.dataset.accessible='true';
  button.addEventListener('click',()=>{try{selected=api.toggleSpatialSelection(api.input,selected,p.id);render();message.textContent='로컬 선택 '+selected.length+'개 · '+(plan.kind==='seat'?'실제 예약 없음':'원본 기록 유지');}catch(e){message.textContent=e.message;}});
  if(!controls.has(p.id))controls.set(p.id,[]);controls.get(p.id).push(button);return button;
 }
 for(const p of plan.points){
  const li=make('li');li.dataset.listPoint=p.id;li.append(addButton(p,false),make('span',(plan.kind==='seat'?'':String(plan.points.indexOf(p)+1)+' · ')+p.positionLabel+' · '+p.note,'spatial-note'));list.append(li);
  if(p.x!==null){const button=addButton(p,true);button.style.left=(p.x+.5)/plan.width*100+'%';button.style.top=(p.y+.5)/plan.height*100+'%';stage.append(button);}
 }
 for(const r of plan.routes)routeList.append(make('li',r.label+' · '+(r.status==='recorded'?'기록됨':'미확인')+' · '+r.pointIds.map(id=>byId.get(id).label).join(' → ')));
 if(!plan.routes.length)routeList.append(make('li','경로 기록 없음'));
 function render(){
  const p=byId.get(selected[selected.length-1]);
  title.textContent=p?p.label:'선택 없음';status.textContent=p?p.statusLabel:'선택된 항목 없음';
  const rows=p?[['위치',p.positionLabel],['접근 가능',p.accessible===null?'정보 없음':p.accessible?'예':'아니요'],['기록',p.note]]:[];
  facts.replaceChildren(...rows.flatMap(([k,v])=>[make('dt',k),make('dd',v)]));
  tray.replaceChildren(...selected.map(id=>{const li=make('li',byId.get(id).label+' '),remove=make('button','선택 해제');remove.type='button';remove.setAttribute('aria-label',byId.get(id).label+' 선택 해제');remove.addEventListener('click',()=>{selected=api.toggleSpatialSelection(api.input,selected,id);render();const fallback=controls.get(id)?.find(b=>b.classList.contains('spatial-list-button')&&!b.hidden&&!b.disabled);(fallback??tray.querySelector('button')??(plan.kind==='seat'?filter:plan.kind==='facility'?stateFilter:region)).focus();message.textContent='선택 해제 · 원본 기록 유지';});li.append(remove);return li;}));
  if(!selected.length)tray.append(make('li','선택 없음'));
  for(const [id,bs] of controls)for(const button of bs){button.setAttribute('aria-pressed',String(selected.includes(id)));button.hidden=!visible(byId.get(id));}
  for(const li of list.children)li.hidden=!visible(byId.get(li.dataset.listPoint));
  count.textContent='표시 '+plan.points.filter(visible).length+' / '+plan.points.length+'개 · 선택 '+selected.length+'개';
 }
 filter.addEventListener('change',render);stateFilter.addEventListener('change',render);
 if(!plan.points.length)wrap.append(make('p','등록된 위치 없음'));
 else if(!plan.points.some(p=>p.x!==null))wrap.append(make('p','표시할 좌표 없음 · 목록에서 확인'));
 region.append(stage);if(plan.points.some(p=>p.x!==null))wrap.append(mapToggle);wrap.append(region,make('h4','전체 목록'),list);
 detail.append(title,status,facts,make('h4',plan.kind==='seat'?'선택 트레이 (최대 '+plan.selectionLimit+'석)':plan.kind==='facility'?'선택 설비':'선택 위치'),tray,message);
 if(plan.kind==='location')detail.append(make('h4','경로 기록'),routeList);
 first.replaceWith(wrap);second.replaceWith(detail);panels.forEach(p=>p.dataset.spatialAttached='true');render();return true;
}
export const SPATIAL_CSS='.spatial-view,.spatial-detail{display:grid;gap:var(--kit-sp-near);min-width:0}.spatial-view [hidden],.spatial-detail [hidden]{display:none!important}.spatial-note{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small));overflow-wrap:anywhere}.spatial-scroll{overflow:auto;max-width:100%;min-width:0;border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.spatial-stage{position:relative;width:100%;background-color:var(--kit-sunken);background-image:linear-gradient(to right,var(--kit-border) 1px,transparent 1px),linear-gradient(to bottom,var(--kit-border) 1px,transparent 1px);background-size:calc(100% / var(--spatial-cols)) calc(100% / var(--spatial-rows))}.spatial-stage-label{text-align:center;background:var(--kit-soft);padding:var(--kit-sp-near);border-radius:var(--kit-radius)}.spatial-lines{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.spatial-route{stroke:var(--kit-action);stroke-width:2}.spatial-route.is-unknown{stroke:var(--kit-muted);stroke-dasharray:5 4}.spatial-point,.spatial-list-button,.spatial-detail button{font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);cursor:pointer;min-height:44px}.spatial-point{position:absolute;transform:translate(-50%,-50%);width:48px;height:48px;padding:2px;display:grid;align-content:center;justify-items:center;overflow:hidden}.spatial-point strong{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.spatial-point span{font-size:12px;overflow:hidden;max-width:100%;white-space:nowrap;text-overflow:ellipsis}.spatial-view button[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 2px var(--kit-action)}.spatial-view button:disabled{background:var(--kit-sunken);color:var(--kit-muted);cursor:not-allowed;text-decoration:line-through}.spatial-list{display:grid;gap:var(--kit-sp-tight);list-style:none;padding:0;margin:0}.spatial-list li{display:grid;gap:var(--kit-sp-tight);min-width:0}.spatial-list-button{text-align:start;padding:var(--kit-sp-near);display:flex;justify-content:space-between;align-items:center;gap:var(--kit-sp-tight);flex-wrap:wrap;overflow-wrap:anywhere}.spatial-detail dl{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:var(--kit-sp-near)}.spatial-detail dd{margin:0;overflow-wrap:anywhere}.spatial-detail ul{padding-inline-start:1.5em;overflow-wrap:anywhere}.spatial-view h4,.spatial-detail h4{margin:0;font-size:max(16px,var(--kit-t-sub))}.spatial-view :focus-visible,.spatial-detail :focus-visible{outline:2px solid var(--kit-focus);outline-offset:-2px}.spatial-view label{display:flex;align-items:center;min-height:44px;gap:var(--kit-sp-near)}@media(max-width:640px){.spatial-scroll{display:none}.spatial-detail dl{grid-template-columns:1fr}}.spatial-view select{min-height:44px;min-width:0;max-width:100%;font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.spatial-view [data-point-status=fault]{border-inline-start:3px solid var(--kit-danger)}.spatial-view [data-point-status=warning]{border-inline-start:3px dashed var(--kit-muted)}.spatial-view [data-point-status=unknown]{border-style:dashed}.spatial-view [data-accessible=true]{border-block-end:3px double var(--kit-action)}.spatial-map-toggle{display:none}.spatial-detail{overflow-wrap:anywhere}.spatial-detail ul:has(button){list-style:none;padding:0;display:grid;gap:var(--kit-sp-tight)}.spatial-detail ul:has(button) li{display:flex;align-items:center;justify-content:space-between;gap:var(--kit-sp-tight);flex-wrap:wrap}.spatial-detail button{padding:var(--kit-sp-tight) var(--kit-sp-near);max-width:100%;overflow-wrap:anywhere}.spatial-list-button strong{min-width:0;overflow-wrap:anywhere}@media(max-width:640px){.spatial-map-toggle{display:block;min-height:44px;max-width:100%;font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-near);cursor:pointer}.spatial-scroll[data-mobile-expanded=true]{display:block;max-block-size:24rem}}';
