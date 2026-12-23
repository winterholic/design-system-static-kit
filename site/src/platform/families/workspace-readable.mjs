// Version-pinned, authored runtime bytes. No build-tool-dependent Function#toString.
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
 // Mobile workspace only: stack full task panels, but keep compact KPI-only
 // grids dense when their actual available width can accommodate the cards.
 // Match direct purpose children, not arbitrary cards nested in a grid.
 '@media(max-width:640px){:is(.kit-grid,.kit-lay-slot[data-flow=grid]):has(>[data-purpose="table.inspector"]){grid-template-columns:minmax(0,1fr)!important;align-items:start;grid-auto-rows:auto}:is(.kit-grid,.kit-lay-slot[data-flow=grid]):has(>[data-purpose="table.inspector"])>*{grid-column:auto;min-width:0}}',
 '@media(max-width:640px){:is(.kit-grid,.kit-lay-slot[data-flow=grid]):has(>[data-purpose="card.kpi"]):not(:has(>:not([data-purpose="card.kpi"]))){grid-template-columns:repeat(auto-fit,minmax(min(100%,144px),1fr))!important;grid-auto-rows:auto}:is(.kit-grid,.kit-lay-slot[data-flow=grid]):has(>[data-purpose="card.kpi"]):not(:has(>:not([data-purpose="card.kpi"])))>*{grid-column:auto;min-width:0}[data-purpose="card.kpi"] .pf-card-body{min-width:0}[data-purpose="card.kpi"] .pf-kpi-value{flex-wrap:wrap;min-width:0}[data-purpose="card.kpi"] .pf-kpi-value .pf-num{white-space:normal;overflow-wrap:anywhere;min-width:0;max-width:100%}}',
 // The workspace is a local specimen, not the template's fake project app.
 '.kit-header[data-workspace-study]{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--kit-sp-near);min-width:0}.workspace-study-brand{font-weight:700;color:var(--kit-text);text-decoration:none;display:inline-flex;align-items:center;min-height:44px;overflow-wrap:anywhere}.workspace-study-nav{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight);min-width:0}.workspace-study-nav a{display:inline-flex;align-items:center;min-height:44px;padding:var(--kit-sp-tight) var(--kit-sp-near);border:1px solid var(--kit-border);border-radius:var(--kit-radius);color:var(--kit-text);text-decoration:none;overflow-wrap:anywhere;max-width:100%}.workspace-study-nav a:hover{background:var(--kit-soft)}.workspace-study-nav a:focus-visible,.workspace-study-brand:focus-visible,[data-workspace-target]:focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}[data-workspace-target]{scroll-margin-block-start:1rem}.workspace-study-footer{color:var(--kit-muted);overflow-wrap:anywhere}.kit-page-header[data-workspace-study]{padding-block-end:var(--kit-sp-item)}',
 '@media(max-width:640px){.kit-header[data-workspace-study]{position:static;align-items:flex-start;flex-direction:column}.workspace-study-nav{width:100%}.workspace-study-nav a{font-size:max(14px,var(--kit-t-small));min-width:0}[data-purpose="table.log-viewer"] th button[data-sort]{min-height:44px;min-width:44px;box-sizing:border-box;max-width:100%;white-space:normal}}',
 // Wide layouts reserve more space for a graph, map, canvas or active question,
 // or for the agent evidence panel. Balanced data pairs keep their equal tracks.
 '@media(min-width:1024px){[data-workspace-layout]{align-items:start;grid-auto-rows:auto}[data-workspace-layout="primary"]{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)!important}[data-workspace-layout="evidence"]{grid-template-columns:minmax(0,1fr) minmax(0,1.5fr)!important}[data-workspace-layout]>*{grid-column:auto;min-width:0}[data-workspace-layout]>.pf>[data-ctl=card]{height:auto}}',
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

const READABLE_SOURCE=String.raw`;(function(groupLabel,group,kind){
"use strict";
const doc=document,make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
function layout(){
 const panels=[...doc.querySelectorAll('main [data-purpose="table.inspector"]')];
 if(panels.length!==2)return;
 const grid=panels[0].parentElement;
 if(grid!==panels[1].parentElement||grid.children.length!==2||!grid.matches(".kit-grid,.kit-lay-slot[data-flow=grid]"))return;
 const primary=["topology","spatial","expression"].includes(group)||(group==="civic-learning"&&kind==="assessment")||(group==="trade"&&["commerce","fulfillment"].includes(kind));
 grid.dataset.workspaceLayout=group==="agent-runs"?"evidence":primary?"primary":"balanced";
}
layout();
function navigation(){
 const header=doc.querySelector(".kit-header"),page=doc.querySelector(".kit-page-header"),main=doc.querySelector("main#main");
 const panels=[...doc.querySelectorAll('main [data-purpose="table.inspector"],main [data-purpose="table.log-viewer"]')];
 if(!header||!page||!main||panels.length<2)return;
 const targets=panels.map((panel,i)=>{
  const title=panel.querySelector("h3,.pf-table-title")?.textContent?.trim();
  if(!title)return null;
  const target=panel.querySelector("[id]")||panel;
  if(!target.id){const id="workspace-study-panel-"+(i+1);if(doc.getElementById(id))return null;target.id=id;}
  return {target,title};
 });
 if(targets.some(t=>!t))return;
 const jump=(label,target,cls)=>{
  const a=make("a",label,cls);a.setAttribute("href","#"+target.id);
  target.setAttribute("data-workspace-target","");if(!target.hasAttribute("tabindex"))target.tabIndex=-1;
  a.addEventListener("click",event=>{event.preventDefault();target.focus({preventScroll:true});target.scrollIntoView({block:"start",behavior:"instant"});});
  return a;
 };
 const nav=make("nav",undefined,"workspace-study-nav");nav.setAttribute("aria-label","작업 공간 바로가기");
 for(const {title,target} of targets)nav.append(jump(title,target));
 header.dataset.workspaceStudy="true";header.replaceChildren(jump(groupLabel,main,"workspace-study-brand"),nav);
 page.dataset.workspaceStudy="true";page.querySelector(":scope > .kit-actions")?.remove();
 const footer=doc.querySelector(".kit-footer");if(footer){footer.replaceChildren(make("p","합성 작업 견본 · 실제 외부 서비스 실행 없음","workspace-study-footer"));}
}
navigation();
const names=new WeakMap(),short={available:"가능",reserved:"예약",unavailable:"불가"};
function timeline(){
 for(const view of doc.querySelectorAll(".timeline-view")){
  const buttons=[...view.querySelectorAll(".timeline-interval")];
  if(!buttons.length)continue;
  for(const b of buttons){
   if(!names.has(b)){const label=b.querySelector("strong"),note=b.querySelector("span");if(!label||!note)continue;names.set(b,{label,note});}
   const n=names.get(b);if(!n)continue;
   b.title=b.getAttribute("aria-label")||"";
   if(b.hasAttribute("data-study-index")){b.replaceChildren(n.label,n.note);b.removeAttribute("data-study-index");}
  }
  view.querySelector(".timeline-study-key")?.remove();
  if(innerWidth<=640||!buttons.every(b=>names.has(b))||!buttons.some(b=>b.scrollWidth>b.clientWidth+1||[...b.children].some(e=>e.scrollWidth>e.clientWidth+1)))continue;
  const key=make("section",undefined,"timeline-study-key"),list=make("ol");
  key.setAttribute("aria-label","시간축 구간 목록");key.append(make("h4","구간 번호 · 전체 기록"),list);
  for(const [i,b] of buttons.entries()){
   const n=names.get(b),id=String(i+1),li=make("li"),body=make("div");
   const track=b.closest(".timeline-row")?.querySelector(".timeline-track-label strong")?.textContent||"";
   li.append(make("span",id),body);body.append(make("strong",n.label.textContent),make("p",track),make("p",n.note.textContent));list.append(li);
   b.dataset.studyIndex=id;b.replaceChildren(make("strong",id));
  }
  view.append(key);
 }
}
function compact(){
 for(const b of doc.querySelectorAll(".spatial-point")){
  const s=short[b.dataset.pointStatus],label=b.querySelector("span");
  if(s&&label&&label.textContent!==s&&b.title&&b.getAttribute("aria-label"))label.textContent=s;
 }
 for(const note of doc.querySelectorAll(".ledger-entries button[data-reconcile-id]>.ledger-note")){
  const parts=note.textContent.split(" · ");if(parts.length!==2)continue;
  const amounts=parts[1].split(" / ");if(amounts.length!==2)continue;
  note.parentElement.setAttribute("aria-label",note.parentElement.textContent);
  note.className="ledger-study-note";note.replaceChildren(...[parts[0],...amounts].map(s=>make("span",s)));
 }
}
let pending=false;
const observer=new MutationObserver(records=>{
 if(records.some(r=>r.target.nodeType===1&&r.target.closest(".ledger-view,.spatial-view")))schedule();
});
function observe(){observer.observe(doc.body,{childList:true,subtree:true});}
function update(){pending=false;observer.disconnect();try{compact();timeline();}finally{observe();}}
function schedule(){if(!pending){pending=true;requestAnimationFrame(update);}}
update();addEventListener("resize",schedule,{passive:true});if(doc.fonts)doc.fonts.ready.then(schedule);
})`;
export function readableWorkspaceHTML(html,groupLabel="전문 작업 공간",group="",kind=null){
 if(typeof html!=='string'||!html.includes('</style>')||!html.includes('</body>'))throw new TypeError('Canonical standalone required');
 const label=JSON.stringify([groupLabel,group,kind]).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 return html.replace('</style>',()=> '\n'+WORKSPACE_STUDY_2_CSS+'\n</style>').replace('</body>',()=>'<script>'+READABLE_SOURCE+'(...'+label+');</script></body>');
}
