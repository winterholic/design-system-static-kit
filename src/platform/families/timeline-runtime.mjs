export function attachTimeline(doc,plan){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];
 if(panels.length!==2||panels.some(p=>p.dataset.timelineAttached))return false;
 const [first,second]=panels.map(p=>p.querySelector('.pf-inspector'));if(!first||!second)return false;
 const make=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const wrapper=make('div',undefined,'timeline-view');wrapper.append(make('p',plan.originLabel+' · '+(plan.kind==='media'?'로컬 재생 위치만 조절 · 실제 재생 없음':'반열린 구간 [시작, 종료) · 실제 변경 없음'),'timeline-caption'));
 const region=make('div',undefined,'timeline-scroll');region.setAttribute('role','region');region.setAttribute('aria-label','시간축 작업 공간');region.setAttribute('data-layout-scroll','');region.tabIndex=0;
 const grid=make('div',undefined,'timeline-grid');grid.style.setProperty('--timeline-width',Math.max(620,(plan.ticks.length-1)*66)+'px');
 const axis=make('div',undefined,'timeline-axis');axis.append(make('span','시간','timeline-track-label'));const scale=make('div',undefined,'timeline-scale');
 for(const [i,t] of plan.ticks.entries()){const mark=make('span',t.label,'timeline-tick');mark.style.left=t.value/plan.duration*100+'%';if(i===0)mark.dataset.edge='start';if(i===plan.ticks.length-1)mark.dataset.edge='end';scale.append(mark);}
 axis.append(scale);grid.append(axis);
 const inspector=make('section',undefined,'timeline-inspector');inspector.setAttribute('aria-label','선택 구간 상세');
 const head=make('h4','선택 구간'),status=make('p','선택 없음');status.setAttribute('role','status');const facts=make('dl');
 const issueList=make('ul');issueList.setAttribute('aria-label','검토 필요 항목');
 const all=plan.tracks.flatMap(t=>t.intervals),byId=new Map(all.map(x=>[x.id,x]));
 const buttons=new Map(),heads=[];let selected=null;
 for(const issue of plan.issues)issueList.append(make('li',issue.label+' · '+issue.ids.map(id=>byId.get(id).label).join(' / ')));
 if(!plan.issues.length)issueList.append(make('li','검토 필요 항목 없음'));
 inspector.append(head,status,facts,make('h4','검토 필요 항목'),issueList);
 function choose(id){
  const x=byId.get(id);if(!x)return;selected=id;const track=plan.tracks.find(t=>t.id===x.trackId);
  head.textContent=x.label;status.textContent='기록 상태: '+x.statusLabel;
  const rows=[['트랙',track.label],['기간',x.startLabel+' – '+x.endLabel],['길이',String(x.end-x.start)+' '+plan.unit],['잠금',track.locked?'잠김':'읽기 전용'],['선행',x.dependsOn.map(d=>byId.get(d).label).join(', ')||'없음'],['검토',plan.issues.filter(i=>i.ids.includes(id)).map(i=>i.label).join(', ')||'없음']];
  facts.replaceChildren(...rows.flatMap(([k,v])=>[make('dt',k),make('dd',v)]));
  for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===selected));
 }
 for(const t of plan.tracks){
  const row=make('div',undefined,'timeline-row');row.dataset.trackId=t.id;
  const label=make('div',undefined,'timeline-track-label');label.append(make('strong',t.label));if(t.locked)label.append(make('span','잠김','timeline-caption'));
  const lane=make('div',undefined,'timeline-lanes');lane.style.setProperty('--lanes',String(t.lanes));lane.style.setProperty('--ticks',String(plan.ticks.length-1));
  if(!t.intervals.length)lane.append(make('p','등록된 구간 없음','timeline-empty'));
  for(const x of t.intervals){
   const b=make('button',undefined,'timeline-interval');b.type='button';b.dataset.intervalId=x.id;b.dataset.intervalState=x.status;b.dataset.issue=String(plan.issues.some(i=>i.ids.includes(x.id)));b.style.left=x.start/plan.duration*100+'%';b.style.width=(x.end-x.start)/plan.duration*100+'%';b.style.top=(x.lane*64+6)+'px';
   b.setAttribute('aria-label',x.label+' · '+x.statusLabel+' · '+x.startLabel+' – '+x.endLabel);
   b.append(make('strong',x.label),make('span',x.statusLabel+' · '+x.startLabel+' – '+x.endLabel));b.addEventListener('click',()=>choose(x.id));lane.append(b);buttons.set(x.id,b);
  }
  if(plan.kind==='media'){const head=make('span',undefined,'timeline-playhead');head.setAttribute('aria-hidden','true');lane.append(head);heads.push(head);}
  row.append(label,lane);grid.append(row);
 }
 if(plan.kind==='media'){
  const label=make('label','재생 위치','timeline-range'),range=make('input'),output=make('output','00:00');
  range.type='range';range.min='0';range.max=String(plan.duration);range.step='1';range.value='0';range.setAttribute('aria-label','재생 위치');
  const update=()=>{const v=Number(range.value);output.textContent=String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');range.setAttribute('aria-valuetext',output.textContent);for(const h of heads)h.style.left=v/plan.duration*100+'%';};
  range.addEventListener('input',update);label.append(range,output);wrapper.append(label);update();
 }
 region.append(grid);wrapper.append(region);
 first.replaceWith(wrapper);second.replaceWith(inspector);panels.forEach(p=>p.dataset.timelineAttached='true');
 if(all.length)choose(all[0].id);return true;
}
export const TIMELINE_CSS='.timeline-view,.timeline-inspector{display:grid;gap:var(--kit-sp-near);min-width:0}.timeline-caption{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small));overflow-wrap:anywhere}.timeline-scroll{max-width:100%;min-width:0;overflow:auto;border:1px solid var(--kit-border);border-radius:var(--kit-radius)}.timeline-grid{min-width:calc(9rem + var(--timeline-width));display:grid}.timeline-axis,.timeline-row{display:grid;grid-template-columns:9rem minmax(0,1fr);border-block-end:1px solid var(--kit-border)}.timeline-axis{min-height:44px}.timeline-track-label{position:sticky;left:0;z-index:2;background:var(--kit-surface);border-inline-end:1px solid var(--kit-border);padding:var(--kit-sp-near);display:grid;align-content:center;gap:var(--kit-sp-tight);overflow-wrap:anywhere}.timeline-scale,.timeline-lanes{position:relative;min-width:0}.timeline-tick{position:absolute;top:50%;transform:translate(-50%,-50%);font-size:12px;white-space:nowrap;font-variant-numeric:tabular-nums}.timeline-tick[data-edge=start]{transform:translate(0,-50%)}.timeline-tick[data-edge=end]{transform:translate(-100%,-50%)}.timeline-lanes{min-height:calc(var(--lanes)*64px);background:repeating-linear-gradient(to right,transparent 0,transparent calc(100% / var(--ticks) - 1px),var(--kit-border) calc(100% / var(--ticks) - 1px),var(--kit-border) calc(100% / var(--ticks)))}.timeline-interval{position:absolute;box-sizing:border-box;min-width:0;height:52px;display:grid;align-content:center;gap:2px;text-align:start;padding:4px 6px;border:1px solid var(--kit-border);border-inline-start:3px solid var(--kit-action);border-radius:var(--kit-radius);background:var(--kit-soft);color:var(--kit-text);font:inherit;overflow:hidden;cursor:pointer}.timeline-interval>*{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.timeline-interval span{font-size:12px;font-variant-numeric:tabular-nums}.timeline-interval[data-issue=true]{border-inline-start-color:var(--kit-danger)}.timeline-interval[data-interval-state=cancelled]{text-decoration:line-through;background:var(--kit-sunken)}.timeline-interval[aria-pressed=true]{outline:2px solid var(--kit-action);outline-offset:-2px}.timeline-empty{padding:var(--kit-sp-near);color:var(--kit-muted)}.timeline-inspector dl{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:var(--kit-sp-near);margin:0}.timeline-inspector dd{margin:0;overflow-wrap:anywhere}.timeline-inspector ul{padding-inline-start:1.5em;overflow-wrap:anywhere}.timeline-inspector h4{margin:0;font-size:max(16px,var(--kit-t-sub))}.timeline-range{display:grid;gap:var(--kit-sp-tight)}.timeline-range input{width:100%;min-height:44px;accent-color:var(--kit-action)}.timeline-playhead{position:absolute;top:0;bottom:0;width:2px;background:var(--kit-action);z-index:1;pointer-events:none}.timeline-interval:focus-visible,.timeline-scroll:focus-visible{outline:2px solid var(--kit-focus);outline-offset:-2px}@media(max-width:640px){.timeline-grid{min-width:0}.timeline-axis,.timeline-playhead{display:none}.timeline-row{display:block}.timeline-track-label{position:static;border:0;border-block-end:1px solid var(--kit-border)}.timeline-lanes{display:grid;min-height:0;background:none;gap:var(--kit-sp-tight);padding:var(--kit-sp-near)}.timeline-interval{position:static;width:100%!important;height:auto;min-height:44px}.timeline-interval>*{white-space:normal;overflow-wrap:anywhere}.timeline-inspector dl{grid-template-columns:1fr}}';
