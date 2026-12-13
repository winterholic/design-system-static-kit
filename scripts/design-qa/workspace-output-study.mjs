// Closed research revision. Never modifies released standalone output.
export const WORKSPACE_STUDY='workspaces-readable-1';
export const WORKSPACE_STUDY_CSS=[
 '@media(max-width:640px){.kit-grid:has(.kit-ctl-card),.kit-lay-slot[data-flow=grid]:has(.kit-ctl-card){grid-template-columns:minmax(0,1fr)!important}.kit-grid:has(.kit-ctl-card)>*,.kit-lay-slot[data-flow=grid]:has(.kit-ctl-card)>*{grid-column:auto;min-width:0}}',
 // Preserve exact timeline positions. The full label/status/time is kept
 // in the accessible name, title and original inspector.
 '.timeline-interval{grid-template-columns:minmax(0,1fr)}.timeline-interval>*{min-width:0;max-width:100%}',
 // Seats retain their actual position, dimensions and available-state
 // semantics; compact visible labels coexist with the full list and title.
 '.spatial-point{grid-template-columns:minmax(0,1fr)}.spatial-point>*{min-width:0}',
].join('\n');
export const WORKSPACE_STUDY_2='workspaces-readable-2';
export const WORKSPACE_STUDY_2_CSS=WORKSPACE_STUDY_CSS+'\n'+[
 '.timeline-interval[data-study-index]{display:grid;place-items:center;align-content:center;padding:2px;font-variant-numeric:tabular-nums;text-align:center}',
 '.timeline-interval[data-study-index]>strong{font-size:14px;line-height:1.2;overflow:visible;white-space:nowrap}',
 '.timeline-study-key{display:grid;gap:var(--kit-sp-near);margin-top:var(--kit-sp-near);min-width:0}',
 '.timeline-study-key h4{margin:0;font-size:max(16px,var(--kit-t-sub))}',
 '.timeline-study-key ol{margin:0;padding:0;list-style:none;display:grid;gap:var(--kit-sp-tight)}',
 '.timeline-study-key li{display:grid;grid-template-columns:2.25rem minmax(0,1fr);gap:var(--kit-sp-near);align-items:start;border-block-end:1px solid var(--kit-border);padding-block:var(--kit-sp-tight)}',
 '.timeline-study-key li>div{display:grid;gap:2px;min-width:0;overflow-wrap:anywhere}',
 '.timeline-study-key li>span{background:var(--kit-soft);border:1px solid var(--kit-border);border-radius:var(--kit-radius);text-align:center;padding:4px;font-weight:650}',
 '.timeline-study-key li p{margin:0;color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}',
 '.ledger-study-note{display:grid;gap:2px;min-width:0}.ledger-study-note>span{display:block;min-width:0;color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}'
].join('\n');
export const SEAT_SHORT=Object.freeze({available:'가능',reserved:'예약',unavailable:'불가'});
export function studyTransform(config){
 const style=document.querySelector('head>style');
 if(!style)throw Error('Original stylesheet missing');
 style.textContent+='\n'+config.css;
 let timeline=0,seats=0;
 for(const button of document.querySelectorAll('.timeline-interval')){
  const full=button.getAttribute('aria-label');
  if(!full)throw Error('Timeline accessible name missing');
  button.title=full;
  for(const child of button.children)child.title=child.textContent;
  timeline++;
 }
 for(const button of document.querySelectorAll('.spatial-point')){
  const short=config.seatShort[button.dataset.pointStatus];
  if(!short)continue;
  const label=button.querySelector('span');
  if(!label||!button.title||!button.getAttribute('aria-label'))throw Error('Seat semantics missing');
  label.textContent=short;seats++;
 }
 let indexed=0,ledgerNotes=0;
 if(config.revision==='workspaces-readable-2'){
  const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  // A short bar is a duration marker, not a text box. Use numbered bars
  // and a complete ordered key when text truly cannot fit. Keep the original
  // button object, dataset, aria-label, pressed state and click listeners.
  if(innerWidth>640)for(const view of document.querySelectorAll('.timeline-view')){
   const buttons=[...view.querySelectorAll('.timeline-interval')];
   if(!buttons.some(b=>b.scrollWidth>b.clientWidth+1||[...b.children].some(e=>e.scrollWidth>e.clientWidth+1)))continue;
   const key=make('section',undefined,'timeline-study-key');key.setAttribute('aria-label','시간축 구간 목록');
   const list=make('ol');key.append(make('h4','구간 번호 · 전체 기록'),list);
   for(const [i,b] of buttons.entries()){
    const strong=b.querySelector('strong'),note=b.querySelector('span');
    if(!strong||!note)throw Error('Missing timeline label');
    const id=String(i+1),fullLabel=strong.textContent,fullNote=note.textContent,full=b.getAttribute('aria-label');
    const original={left:b.style.left,width:b.style.width,top:b.style.top,aria:full};
    const li=make('li'),body=make('div');li.append(make('span',id),body);
    const track=b.closest('.timeline-row')?.querySelector('.timeline-track-label strong')?.textContent??'';
    body.append(make('strong',fullLabel),make('p',track),make('p',fullNote));list.append(li);
    b.dataset.studyIndex=id;
    b.replaceChildren(make('strong',id));
    if(b.style.left!==original.left||b.style.width!==original.width||b.style.top!==original.top||b.getAttribute('aria-label')!==original.aria)throw Error('Timeline geometry or name changed');
    indexed++;
   }
   view.append(key);
  }
  // A reconciliation note is data, not a single-line action label.
  // Split its original fields rather than abbreviate amounts or missing state.
  for(const note of document.querySelectorAll('.ledger-entries button[data-reconcile-id]>.ledger-note')){
   const full=note.textContent,parts=full.split(' · ');
   if(parts.length!==2)continue;
   const amounts=parts[1].split(' / ');
   if(amounts.length!==2)continue;
   const button=note.parentElement;
   button.setAttribute('aria-label',button.textContent);
   note.className='ledger-study-note';
   note.replaceChildren(...[parts[0],...amounts].map(s=>make('span',s)));
   ledgerNotes++;
  }
 }
 return {timeline,seats,indexed,ledgerNotes};
}
