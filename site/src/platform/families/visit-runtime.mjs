export function attachVisits(doc,p){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];if(panels.length!==2||panels.some(x=>x.dataset.visitsAttached))return false;
 const [a,b]=panels.map(x=>x.querySelector('.pf-inspector'));if(!a||!b)return false;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const visitHistory=make('section',undefined,'visit-view');visitHistory.setAttribute('aria-label','방문 기록 연표');
 const schedule=make('section',undefined,'visit-view');schedule.setAttribute('aria-label','예약 일정');
 const list=make('ol',undefined,'visit-history-list');list.setAttribute('aria-label','방문 목록');
 const detail=make('section',undefined,'visit-detail');detail.setAttribute('aria-label','선택 방문 상세');
 const heading=make('h4','선택 방문 없음'),facts=make('dl'),status=make('p');status.setAttribute('role','status');
 const returnLink=make('button','연결 예약으로 돌아가기');returnLink.type='button';returnLink.hidden=true;let appointmentOrigin=null;returnLink.addEventListener('click',()=>{if(appointmentOrigin?.isConnected)appointmentOrigin.focus();});
 const visitButtons=new Map(),byVisit=new Map(p.visits.map(v=>[v.id,v]));
 function choose(v,focus=false){
  heading.textContent=v.day+' · '+v.kindLabel;status.textContent='선택된 방문 '+v.id;
  facts.replaceChildren(...v.measurements.flatMap(m=>{const dd=make('dd',m.display);dd.dataset.measurementState=m.state;return [make('dt',m.label),dd];}));
  if(!v.measurements.length)facts.append(make('dt','측정'),make('dd','측정 기록 없음'));
  for(const [id,button] of visitButtons)button.setAttribute('aria-pressed',String(id===v.id));if(focus)visitButtons.get(v.id)?.focus();
 }
 for(const v of p.visits){const li=make('li'),btn=make('button');btn.type='button';btn.dataset.visitId=v.id;btn.append(make('strong',v.day),make('span',v.kindLabel));btn.addEventListener('click',()=>{appointmentOrigin=null;returnLink.hidden=true;choose(v);});visitButtons.set(v.id,btn);li.append(btn);list.append(li);}
 if(!p.visits.length)list.append(make('li','방문 기록 없음'));
 detail.append(heading,status,facts,returnLink);visitHistory.append(make('p',p.subject+' · '+(p.access==='restricted'?'측정값 접근 제한':'합성 측정값')+' · 정상/이상 판정 없음','visit-note'),list,detail);
 const filter=make('select'),label=make('label','예약 상태 필터');
 for(const [v,l] of [['all','전체'],['scheduled','예약됨'],['completed','방문 완료'],['cancelled','예약 취소'],['missed','미방문']]){const o=make('option',l);o.value=v;filter.append(o);}
 label.append(filter);
 const count=make('p');count.setAttribute('role','status');count.className='visit-filter-count';
 const rows=make('ul',undefined,'visit-appointment-list');rows.setAttribute('aria-label','예약 기록 목록');
 function render(){
  appointmentOrigin=null;returnLink.hidden=true;rows.replaceChildren();
  const visible=p.appointments.filter(x=>filter.value==='all'||x.state===filter.value);count.textContent='예약 기록 '+visible.length+' / '+p.appointments.length+'건';
  for(const ap of visible){
   const li=make('li');li.dataset.appointmentId=ap.id;li.dataset.appointmentState=ap.state;
   li.append(make('strong',ap.day+' '+ap.time),make('span',ap.kindLabel),make('span',ap.stateLabel,'visit-appointment-status'));
   if(ap.visitId!==null){const btn=make('button','연결 방문 보기');btn.type='button';btn.addEventListener('click',()=>{appointmentOrigin=btn;returnLink.hidden=false;choose(byVisit.get(ap.visitId),true);});li.append(btn);}
   rows.append(li);
  }
  if(!rows.children.length)rows.append(make('li','해당 예약 기록 없음'));
 }
 filter.addEventListener('change',render);schedule.append(make('p','표시 시각은 합성 현지 일정입니다. 실제 예약·취소·의료 판단 없음.','visit-note'),label,count,rows);
 a.replaceWith(visitHistory);b.replaceWith(schedule);panels.forEach(x=>x.dataset.visitsAttached='true');if(p.visits.length)choose(p.visits[0]);render();return true;
}
export const VISIT_CSS='.visit-view,.visit-detail{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-near);min-width:0;overflow-wrap:anywhere}.visit-note{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}.visit-history-list,.visit-appointment-list{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-near)}.visit-history-list{border-inline-start:2px solid var(--kit-border);padding-inline-start:var(--kit-sp-near)}.visit-view button,.visit-view select{font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);box-sizing:border-box;min-height:44px;min-width:0;max-width:100%;padding:var(--kit-sp-near);text-align:start;overflow-wrap:anywhere}.visit-view button{cursor:pointer}.visit-history-list button{display:grid;width:100%;gap:var(--kit-sp-tight)}.visit-history-list button[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.visit-appointment-list li{display:grid;gap:var(--kit-sp-tight);border-block-end:1px solid var(--kit-border);padding-block-end:var(--kit-sp-near)}.visit-detail dl{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:var(--kit-sp-near);margin:0;font-variant-numeric:tabular-nums}.visit-detail dd{margin:0;overflow-wrap:anywhere}.visit-detail [data-measurement-state=withheld],.visit-detail [data-measurement-state=missing]{color:var(--kit-muted)}.visit-view label{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-tight)}.visit-view h4{margin:0;font-size:max(16px,var(--kit-t-sub))}.visit-view :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}@media(max-width:640px){.visit-detail dl{grid-template-columns:1fr}}.visit-detail{padding:var(--kit-sp-near);background:var(--kit-soft);border-radius:var(--kit-radius)}.visit-detail dt{color:var(--kit-muted)}.visit-detail [data-measurement-state=recorded]{font-weight:650}.visit-detail [data-measurement-state=missing]{font-style:italic}.visit-detail [data-measurement-state=withheld]{border-inline-start:2px solid var(--kit-border);padding-inline-start:var(--kit-sp-tight)}.visit-view [hidden]{display:none!important}.visit-filter-count{font-variant-numeric:tabular-nums;color:var(--kit-muted)}.visit-appointment-status{justify-self:start;padding:var(--kit-sp-tight) var(--kit-sp-near);border:1px solid var(--kit-border);border-radius:var(--kit-radius);font-weight:600}.visit-appointment-list [data-appointment-state=cancelled] .visit-appointment-status,.visit-appointment-list [data-appointment-state=missed] .visit-appointment-status{border-style:dashed}';
