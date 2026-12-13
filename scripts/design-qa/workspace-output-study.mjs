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
 return {timeline,seats};
}
