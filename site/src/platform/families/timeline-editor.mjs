export function attachTimelineEditor(doc,initial,api){
 const host=doc.querySelector('.timeline-inspector');if(!host||host.dataset.timelineEditor)return false;
 let draft=api.normalizeTimeline(initial);
 const make=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const details=make('details');details.className='timeline-draft';details.append(make('summary','일정 초안 편집 (로컬)'));
 details.append(make('p','원래 기록과 위의 시간축은 유지됩니다. 변경안은 아래 별도 시간축과 JSON에 표시합니다. 새 충돌은 거절합니다.'));
 const select=make('select'),track=make('select'),start=make('input'),end=make('input');
 for(const field of [start,end]){field.type='number';field.min='0';field.max=String(initial.duration);field.step='1';}
 const label=(s,e)=>{const l=make('label',s);l.append(e);return l;};
 const button=s=>{const b=make('button',s);b.type='button';return b;};
 const apply=button('초안 적용'),reset=button('초안 초기화');
 const status=make('p','초안 변경 없음');status.setAttribute('role','status');status.dataset.timelineDraftStatus='true';
 const output=make('textarea');output.readOnly=true;output.rows=6;output.setAttribute('aria-label','일정 초안 JSON');
 const changes=make('ul');changes.setAttribute('aria-label','초안 구간');
 const figure=make('div');figure.className='timeline-draft-tracks';figure.setAttribute('role','region');figure.setAttribute('aria-label','초안 시간축');
 const options=(el,values)=>el.replaceChildren(...values.map(x=>{const o=make('option',x.label);o.value=x.id;return o;}));
 const form=make('div');form.className='timeline-draft-form';
 function fields(){
  const x=draft.intervals.find(x=>x.id===select.value);if(!x){apply.disabled=true;return;}
  track.value=x.trackId;start.value=String(x.start);end.value=String(x.end);
  apply.disabled=draft.tracks.find(t=>t.id===x.trackId).locked||['cancelled','unavailable','done'].includes(x.status);
 }
 function render(){
  const p=api.planTimeline(draft);
  output.value=JSON.stringify({version:1,mode:api.mode,input:draft},null,2);
  changes.replaceChildren(...p.tracks.flatMap(t=>t.intervals.map(x=>make('li',t.label+' · '+x.label+' · '+x.startLabel+' – '+x.endLabel))));
  if(!draft.intervals.length)changes.append(make('li','등록된 구간 없음'));
  figure.replaceChildren(...p.tracks.map(t=>{
   const row=make('div');row.className='timeline-draft-row';row.append(make('strong',t.label));
   const bars=make('div');bars.className='timeline-draft-bars';bars.style.minHeight=(t.lanes*30+6)+'px';
   for(const x of t.intervals){const bar=make('span',x.label);bar.className='timeline-draft-bar';bar.dataset.draftInterval=x.id;bar.style.left=x.start/p.duration*100+'%';bar.style.width=(x.end-x.start)/p.duration*100+'%';bar.style.top=(x.lane*30+3)+'px';bar.title=x.label+' · '+x.startLabel+' – '+x.endLabel;bars.append(bar);}
   if(!t.intervals.length)bars.append(make('span','빈 트랙'));
   row.append(bars);return row;
  }));
 }
 select.addEventListener('change',fields);
 apply.addEventListener('click',()=>{
  try{
   if(!start.value.trim()||!end.value.trim())throw new TypeError('시작·종료 값을 입력하세요.');
   draft=api.editTimelineDraft(draft,{kind:'reschedule',id:select.value,trackId:track.value,start:Number(start.value),end:Number(end.value)});
   render();fields();status.textContent='로컬 초안 반영 · 원본 유지';
  }catch(e){status.textContent='변경 거절: '+e.message;}
 });
 reset.addEventListener('click',()=>{draft=api.normalizeTimeline(initial);render();fields();status.textContent='초안 초기화 · 원본 유지';});
 options(select,draft.intervals);options(track,draft.tracks);form.append(label('편집 구간',select),label('대상 트랙',track),label('시작 ('+(initial.kind==='media'?'초':'분')+')',start),label('종료 ('+(initial.kind==='media'?'초':'분')+')',end),apply,reset);
 details.append(form,status,figure,changes,label('재생 가능한 초안 JSON',output));host.append(details);host.dataset.timelineEditor='true';fields();render();return true;
}
export const TIMELINE_EDITOR_CSS='.timeline-draft{min-width:0;overflow-wrap:anywhere;border-block-start:1px solid var(--kit-border);padding-block-start:var(--kit-sp-item)}.timeline-draft summary{min-height:44px;align-content:center;font-weight:600;cursor:pointer}.timeline-draft-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--kit-sp-near)}.timeline-draft label{display:grid;gap:var(--kit-sp-tight);min-width:0}.timeline-draft :is(select,input,textarea,button){box-sizing:border-box;max-width:100%;min-width:0;min-height:44px;border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-near);background:var(--kit-surface);color:var(--kit-text);font:inherit}.timeline-draft button{cursor:pointer}.timeline-draft button:disabled{opacity:.6;cursor:not-allowed}.timeline-draft textarea{width:100%;resize:vertical;font-family:var(--kit-mono)}.timeline-draft :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.timeline-draft-tracks{display:grid;gap:var(--kit-sp-tight);margin-block:var(--kit-sp-near)}.timeline-draft-row{display:grid;gap:var(--kit-sp-tight);min-width:0}.timeline-draft-bars{position:relative;min-width:0;background:var(--kit-sunken);border:1px solid var(--kit-border)}.timeline-draft-bar{position:absolute;display:block;box-sizing:border-box;height:26px;padding-inline:4px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;background:var(--kit-soft);border-inline-start:2px solid var(--kit-action);font-size:12px}.timeline-draft ul{padding-inline-start:1.5em}@media(max-width:640px){.timeline-draft-form{grid-template-columns:1fr}}';
