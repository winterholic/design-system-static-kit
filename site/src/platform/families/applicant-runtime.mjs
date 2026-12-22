export function attachApplicantReview(doc,p){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];if(panels.length!==2||panels.some(x=>x.dataset.applicantAttached))return false;
 const [a,b]=panels.map(x=>x.querySelector('.pf-inspector'));if(!a||!b)return false;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const left=make('section',undefined,'applicant-view');left.setAttribute('aria-label','지원자 기록');
 const right=make('section',undefined,'applicant-view');right.setAttribute('aria-label','비교 및 인터뷰');
 const byId=new Map(p.applicants.map(a=>[a.id,a])),selected=[];
 const list=make('ul',undefined,'applicant-list');list.setAttribute('aria-label','지원자 목록');
 const filter=make('select'),filterLabel=make('label','지원 단계 필터');
 for(const [value,label] of [['all','전체'],['applied','지원 접수'],['screening','서류 검토'],['interview','인터뷰'],['offer','제안 기록'],['rejected','탈락 기록'],['withdrawn','지원 철회']]){const o=make('option',label);o.value=value;filter.append(o);}
 filterLabel.append(filter);
 const resultCount=make('p');resultCount.className='applicant-filter-count';resultCount.setAttribute('role','status');
 const meetingCount=make('p');meetingCount.className='applicant-filter-count';meetingCount.setAttribute('role','status');
 const message=make('p');message.setAttribute('role','status');message.dataset.applicantMessage='true';
 const comparison=make('div',undefined,'applicant-comparison'),tray=make('ul',undefined,'applicant-list');tray.setAttribute('aria-label','비교 선택');
 const meetings=make('ul',undefined,'applicant-list');meetings.setAttribute('aria-label','인터뷰 일정 목록');
 const meetingFilter=make('select'),meetingLabel=make('label','인터뷰 상태 필터');
 for(const [value,label] of [['all','전체'],['scheduled','예정'],['completed','완료'],['cancelled','취소'],['missed','미참석']]){const o=make('option',label);o.value=value;meetingFilter.append(o);}
 meetingLabel.append(meetingFilter);
 function renderMeetings(){
  meetings.replaceChildren();const visible=p.interviews.filter(x=>(meetingFilter.value==='all'||x.state===meetingFilter.value)&&(!selected.length||selected.includes(x.applicantId)));
  meetingCount.textContent='인터뷰 '+visible.length+' / '+p.interviews.length+'건'+(selected.length?' · 선택 지원자 기준':'');
  for(const x of visible){const li=make('li');li.dataset.interviewId=x.id;li.dataset.interviewState=x.state;li.append(make('strong',x.day+' '+x.time),make('span',x.applicantId+' · '+x.stateLabel));meetings.append(li);}
  if(!visible.length)meetings.append(make('li','해당 인터뷰 기록 없음'));
 }
 function renderComparison(){
  tray.replaceChildren();comparison.replaceChildren();
  for(const id of selected){const li=make('li'),button=make('button',id+' 비교 해제');button.type='button';button.dataset.removeApplicantId=id;button.addEventListener('click',()=>{toggle(id);if(!list.querySelector('[data-applicant-id="'+id+'"]'))(tray.querySelector('button')??filter).focus();});li.append(button);tray.append(li);}
  if(!selected.length){tray.append(make('li','선택 없음'));comparison.append(make('p','비교할 합성 지원자를 최대 두 명 선택하세요.'));return;}
  const table=make('table'),head=make('thead'),hr=make('tr'),body=make('tbody');
  for(const text of ['평가 항목',...selected]){const th=make('th',text);th.scope='col';hr.append(th);}head.append(hr);
  for(const [i,r] of byId.get(selected[0]).reviews.entries()){const tr=make('tr'),th=make('th',r.label);th.scope='row';tr.append(th);for(const id of selected){const v=byId.get(id).reviews[i],td=make('td',v.display);td.dataset.reviewState=v.state;tr.append(td);}body.append(tr);}
  table.append(make('caption','선택한 과제 평가 근거'),head,body);
  const sc=make('div',undefined,'applicant-scroll');sc.setAttribute('role','region');sc.setAttribute('aria-label','평가 비교표');sc.setAttribute('data-layout-scroll','');sc.tabIndex=0;sc.append(table);comparison.append(sc);
 }
 function toggle(id){
  const i=selected.indexOf(id);
  if(i>=0)selected.splice(i,1);else if(selected.length>=2){message.textContent='비교 선택 한도는 두 명입니다.';return;}else selected.push(id);
  message.textContent='비교 선택 '+selected.length+'명 · 자동 순위 없음';render();list.querySelector('[data-applicant-id="'+id+'"]')?.focus();
 }
 function render(){
  list.replaceChildren();const visible=p.applicants.filter(x=>filter.value==='all'||x.stage===filter.value);
  resultCount.textContent='지원자 '+visible.length+' / '+p.applicants.length+'명 · 비교 선택 '+selected.length+'/2명';
  for(const x of visible){const li=make('li'),btn=make('button');btn.type='button';btn.dataset.applicantId=x.id;btn.dataset.applicantStage=x.stage;btn.setAttribute('aria-pressed',String(selected.includes(x.id)));
   btn.append(make('strong',x.id),make('span',x.stageLabel),make('span',x.reviews.filter(r=>r.state==='recorded').length+'/3 평가 기록','applicant-note'));btn.addEventListener('click',()=>toggle(x.id));li.append(btn);list.append(li);}
  if(!visible.length)list.append(make('li','해당 지원 기록 없음'));
  renderComparison();renderMeetings();
 }
 filter.addEventListener('change',render);meetingFilter.addEventListener('change',renderMeetings);
 left.append(make('p','합성 식별자만 사용 · '+(p.access==='restricted'?'평가값 제한':'과제 근거 표시')+' · 채용 판단 없음','applicant-note'),filterLabel,resultCount,list,message);
 right.append(make('h4','선택 지원자 비교'),tray,comparison,make('p','선택 순서대로 비교합니다. 점수 합산, 추천 및 자동 순위 없음.','applicant-note'),make('h4','인터뷰 일정'),meetingLabel,meetingCount,meetings,make('p','합성 현지 시각 · 실제 일정 변경 없음','applicant-note'));
 a.replaceWith(left);b.replaceWith(right);panels.forEach(x=>x.dataset.applicantAttached='true');render();return true;
}
export const APPLICANT_CSS='.applicant-view,.applicant-comparison{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-near);min-width:0;max-width:100%;overflow-wrap:anywhere}.applicant-note{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}.applicant-list{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-tight)}.applicant-list li{min-width:0;display:grid;gap:var(--kit-sp-tight)}.applicant-view :is(button,select){min-height:44px;min-width:0;max-width:100%;box-sizing:border-box;padding:var(--kit-sp-near);border:1px solid var(--kit-border);border-radius:var(--kit-radius);background:var(--kit-surface);color:var(--kit-text);font:inherit;text-align:start;overflow-wrap:anywhere}.applicant-view button{display:grid;gap:var(--kit-sp-tight);width:100%;cursor:pointer}.applicant-view button[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.applicant-scroll{display:block;width:100%;max-width:100%;min-width:0;overflow:auto;box-sizing:border-box}.applicant-view table{width:100%;min-width:320px;border-collapse:collapse;text-align:start}.applicant-view caption{text-align:start;font-weight:650;padding-block:var(--kit-sp-near)}.applicant-view :is(th,td){padding:var(--kit-sp-tight);border-block-end:1px solid var(--kit-border);text-align:start;font-size:max(14px,var(--kit-t-small));overflow-wrap:anywhere}.applicant-view [data-review-state=withheld],.applicant-view [data-review-state=pending]{color:var(--kit-muted)}.applicant-view label{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-tight)}.applicant-view h4{margin:0;font-size:max(16px,var(--kit-t-sub))}.applicant-view :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.applicant-filter-count{font-variant-numeric:tabular-nums;color:var(--kit-muted);margin:0}.applicant-scroll{max-block-size:24rem}.applicant-view thead th{position:sticky;inset-block-start:0;background:var(--kit-surface);z-index:1}.applicant-view [data-review-state=withheld]{background:var(--kit-sunken);border-inline-start:2px solid var(--kit-border)}.applicant-view [data-review-state=pending]{font-style:italic}.applicant-list [data-applicant-stage] span:first-of-type{font-weight:600}.applicant-list [data-interview-state]{padding:var(--kit-sp-near);border-block-end:1px solid var(--kit-border)}.applicant-list [data-remove-applicant-id]{border-style:dashed}';
