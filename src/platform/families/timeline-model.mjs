// Shared half-open interval contract, with domain-specific meaning.
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const fail=message=>{throw new TypeError(message)};
const states={project:['planned','active','done','delayed','blocked'],reservation:['confirmed','tentative','cancelled','unavailable'],media:['ready','missing']};
const stateNames={planned:'예정',active:'진행 중',done:'완료',delayed:'지연',blocked:'차단',confirmed:'확정',tentative:'임시 예약',cancelled:'취소',unavailable:'사용 불가',ready:'준비됨',missing:'미디어 없음'};
const domainNames={project:'프로젝트 일정',reservation:'자원 예약',media:'멀티트랙 편집'};
const two=x=>String(x).padStart(2,'0');
function parseOrigin(origin){
 if(typeof origin!=='string')fail('Explicit fixed-offset origin required');
 const m=/^(20\d\d)-(\d\d)-(\d\d)T(\d\d):(\d\d):00([+-])(\d\d):(\d\d)$/.exec(origin);
 if(!m)fail('Explicit fixed-offset origin required');
 const [,y,mo,d,h,mi,sign,oh,om]=m;
 if(+oh>14||+om>59||(+oh===14&&+om!==0))fail('Invalid UTC offset');
 const wall=Date.UTC(+y,+mo-1,+d,+h,+mi),date=new Date(wall);
 if(date.getUTCFullYear()!==+y||date.getUTCMonth()!==+mo-1||date.getUTCDate()!==+d||date.getUTCHours()!==+h||date.getUTCMinutes()!==+mi)fail('Invalid calendar origin');
 return {wall,offset:sign+oh+':'+om};
}
export function timelineTimeLabel(data,tick){
 if(data.kind==='media')return two(Math.floor(tick/60))+':'+two(tick%60);
 const {wall}=parseOrigin(data.origin),d=new Date(wall+tick*60000);
 return two(d.getUTCMonth()+1)+'/'+two(d.getUTCDate())+' '+two(d.getUTCHours())+':'+two(d.getUTCMinutes());
}
export function normalizeTimeline(input){
 if(!exact(input,['kind','title','origin','duration','step','tracks','intervals'])||typeof input.kind!=='string'||!Object.hasOwn(states,input.kind)||!text(input.title,100)||!int(input.duration,1,input.kind==='media'?3600:44640)||!int(input.step,1,input.duration)||input.duration%input.step!==0||input.duration/input.step>24||!Array.isArray(input.tracks)||input.tracks.length<1||input.tracks.length>6||!Array.isArray(input.intervals)||input.intervals.length>12)fail('Invalid timeline bounds');
 if(input.kind==='media'){if(input.origin!==null)fail('Media origin must be relative');}else parseOrigin(input.origin);
 const tracks=new Map(),items=new Map();
 for(const t of input.tracks){
  if(!exact(t,['id','label','locked'])||!id(t.id)||tracks.has(t.id)||!text(t.label,80)||typeof t.locked!=='boolean')fail('Invalid track');
  tracks.set(t.id,{...t});
 }
 for(const x of input.intervals){
  if(!exact(x,['id','trackId','label','start','end','status','dependsOn'])||!id(x.id)||items.has(x.id)||!tracks.has(x.trackId)||!text(x.label,80)||!int(x.start,0,input.duration-1)||!int(x.end,x.start+1,input.duration)||!states[input.kind].includes(x.status)||!Array.isArray(x.dependsOn)||x.dependsOn.length>11||new Set(x.dependsOn).size!==x.dependsOn.length||x.dependsOn.some(d=>!id(d))||(input.kind!=='project'&&x.dependsOn.length))fail('Invalid interval');
  items.set(x.id,{...x,dependsOn:[...x.dependsOn]});
 }
 for(const x of items.values())if(x.dependsOn.some(d=>!items.has(d)||d===x.id))fail('Invalid dependency reference');
 const seen=new Set();
 while(seen.size<items.size){
  const next=[...items.values()].find(x=>!seen.has(x.id)&&x.dependsOn.every(d=>seen.has(d)));
  if(!next)fail('Cyclic project dependency');seen.add(next.id);
 }
 return {kind:input.kind,title:input.title,origin:input.origin,duration:input.duration,step:input.step,tracks:[...tracks.values()],intervals:[...items.values()]};
}
export function planTimeline(input){
 const d=normalizeTimeline(input),issues=[],items=new Map(d.intervals.map(x=>[x.id,x]));
 const tracks=d.tracks.map(t=>{
  const rows=d.intervals.filter(x=>x.trackId===t.id).sort((a,b)=>a.start-b.start||a.end-b.end||(a.id<b.id?-1:a.id>b.id?1:0));
  const laneEnds=[],placed=rows.map(x=>{
   let lane=laneEnds.findIndex(end=>end<=x.start);if(lane<0)lane=laneEnds.length;laneEnds[lane]=x.end;
   return {...x,lane,statusLabel:stateNames[x.status],startLabel:timelineTimeLabel(d,x.start),endLabel:timelineTimeLabel(d,x.end)};
  });
  if(d.kind!=='project')for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   const a=rows[i],b=rows[j];if(a.end<=b.start||a.status==='cancelled'||b.status==='cancelled')continue;
   issues.push({kind:'overlap',ids:[a.id,b.id],label:d.kind==='media'?'트랙 겹침':'자원 예약 충돌'});
  }
  return {...t,lanes:Math.max(1,laneEnds.length),intervals:placed};
 });
 if(d.kind==='project')for(const x of d.intervals)for(const dep of x.dependsOn)if(items.get(dep).end>x.start)issues.push({kind:'dependency',ids:[dep,x.id],label:'선행 종료 전 시작'});
 return {kind:d.kind,domainLabel:domainNames[d.kind],duration:d.duration,unit:d.kind==='media'?'초':'분',originLabel:d.origin===null?'상대 시간':d.origin.slice(0,10)+' · UTC'+parseOrigin(d.origin).offset,ticks:Array.from({length:d.duration/d.step+1},(_,i)=>({value:i*d.step,label:timelineTimeLabel(d,i*d.step)})),tracks,issues};
}
export function timelinePageRequest(input,{mode='light'}={}){
 const d=normalizeTimeline(input),p=planTimeline(d);if(!['light','dark'].includes(mode))fail('Invalid mode');
 const items=d.intervals.map(x=>({key:x.label,value:timelineTimeLabel(d,x.start)+' – '+timelineTimeLabel(d,x.end)+' · '+stateNames[x.status]+' · '+d.tracks.find(t=>t.id===x.trackId).label}));
 const tracks=p.tracks.map(t=>({key:t.label,value:t.intervals.length+'건 · '+(t.locked?'잠김':'읽기 전용 견본')+(t.intervals.length?'':' · 빈 트랙')}));
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:p.domainLabel+' · '+p.originLabel+' · 실제 예약·편집·실행 없음',kpis:[{label:'트랙',value:String(d.tracks.length),unit:'개'},{label:'구간',value:String(d.intervals.length),unit:'건'},{label:'검토 필요',value:String(p.issues.length),unit:'건'},{label:'잠긴 트랙',value:String(d.tracks.filter(t=>t.locked).length),unit:'개'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'timeline-tracks',content:{title:p.domainLabel,items:tracks}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'timeline-details',content:{title:'시간 구간 상세',items:items.length?items:[{key:'기록',value:'등록된 구간 없음'}]}}
 ]};
}
