// Synthetic hiring-review specimen. Recorded stages and task evidence only; no ranking or decisions.
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
const fail=m=>{throw new TypeError(m)};
const stages={applied:'지원 접수',screening:'서류 검토',interview:'인터뷰',offer:'제안 기록',rejected:'탈락 기록',withdrawn:'지원 철회'};
const criteria={implementation:'구현 과제',testing:'검증 과제',documentation:'문서화 과제'};
const ratings={demonstrated:'근거 확인',partial:'부분 확인',notDemonstrated:'근거 미확인'};
const interviewStates={scheduled:'예정',completed:'완료',cancelled:'취소',missed:'미참석'};
const known=(map,k)=>typeof k==='string'&&Object.hasOwn(map,k);
const date=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x)&&!Number.isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const time=x=>typeof x==='string'&&/^\d\d:\d\d$/.test(x)&&+x.slice(0,2)<24&&+x.slice(3)<60;
export function normalizeApplicantReview(input){
 if(!exact(input,['title','access','applicants','interviews'])||input.title!=='합성 지원자 평가'||!['full','restricted'].includes(input.access)||!Array.isArray(input.applicants)||input.applicants.length>6||!Array.isArray(input.interviews)||input.interviews.length>12)fail('Invalid applicant snapshot');
 const people=new Map(),meetings=new Map();
 for(const a of input.applicants){
  if(!exact(a,['id','stage','reviews'])||typeof a.id!=='string'||!/^DEMO-[0-9]{3}$/.test(a.id)||people.has(a.id)||!known(stages,a.stage)||!Array.isArray(a.reviews)||a.reviews.length!==3)fail('Invalid synthetic applicant');
  const rows=new Map();
  for(const r of a.reviews){
   if(!exact(r,['criterion','state','rating'])||!known(criteria,r.criterion)||rows.has(r.criterion)||!['recorded','pending','withheld'].includes(r.state)||(r.state==='recorded'?!known(ratings,r.rating):r.rating!==null))fail('Invalid review evidence');
   if(input.access==='restricted'&&r.state==='recorded')fail('Restricted snapshot cannot contain review ratings');
   rows.set(r.criterion,{...r});
  }
  people.set(a.id,{...a,reviews:Object.keys(criteria).map(k=>rows.get(k))});
 }
 for(const x of input.interviews){
  if(!exact(x,['id','applicantId','day','time','state'])||!id(x.id)||meetings.has(x.id)||!people.has(x.applicantId)||!date(x.day)||!time(x.time)||!known(interviewStates,x.state))fail('Invalid interview record');
  if(['rejected','withdrawn'].includes(people.get(x.applicantId).stage)&&x.state==='scheduled')fail('Terminal stage cannot have scheduled interview');
  meetings.set(x.id,{...x});
 }
 return {title:input.title,access:input.access,applicants:[...people.values()],interviews:[...meetings.values()]};
}
export function maskApplicantReview(input){
 const d=normalizeApplicantReview(input);return normalizeApplicantReview({...d,access:'restricted',applicants:d.applicants.map(a=>({...a,reviews:a.reviews.map(r=>r.state==='recorded'?{criterion:r.criterion,state:'withheld',rating:null}:r)}))});
}
export function planApplicantReview(input){
 const d=normalizeApplicantReview(input);
 return {...d,applicants:d.applicants.map(a=>({...a,stageLabel:stages[a.stage],reviews:a.reviews.map(r=>({...r,label:criteria[r.criterion],display:r.state==='recorded'?ratings[r.rating]:r.state==='pending'?'미평가':'접근 제한'}))})),interviews:d.interviews.map(x=>({...x,stateLabel:interviewStates[x.state]})).sort((a,b)=>(a.day+a.time+a.id)<(b.day+b.time+b.id)?-1:1),counts:{applicants:d.applicants.length,scheduled:d.interviews.filter(x=>x.state==='scheduled').length,pending:d.applicants.flatMap(a=>a.reviews).filter(r=>r.state==='pending').length,withheld:d.applicants.flatMap(a=>a.reviews).filter(r=>r.state==='withheld').length}};
}
export function applicantComparison(input,selected){
 const d=planApplicantReview(input),byId=new Map(d.applicants.map(a=>[a.id,a]));
 if(!Array.isArray(selected)||selected.length>2||new Set(selected).size!==selected.length||selected.some(x=>!byId.has(x)))fail('Invalid comparison selection');
 return {columns:selected.map(x=>byId.get(x)),rows:Object.keys(criteria).map(k=>({label:criteria[k],cells:selected.map(x=>byId.get(x).reviews.find(r=>r.criterion===k).display)}))};
}
export function applicantPageRequest(input,{mode='light'}={}){
 const d=planApplicantReview(input);if(!['light','dark'].includes(mode))fail('Invalid mode');
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:'합성 지원자 · 기록된 과제 평가와 인터뷰 · 자동 순위/채용 판단 없음',kpis:[{label:'지원 기록',value:String(d.counts.applicants),unit:'건'},{label:'예정 인터뷰',value:String(d.counts.scheduled),unit:'건'},{label:'미평가 항목',value:String(d.counts.pending),unit:'건'},{label:'접근 제한',value:String(d.counts.withheld),unit:'건'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'applicant-records',content:{title:'지원자 단계 및 평가',items:d.applicants.length?d.applicants.map(a=>({key:a.id,value:a.stageLabel+' · '+a.reviews.map(r=>r.label+' '+r.display).join(' / ')})):[{key:'지원자',value:'기록 없음'}]}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'applicant-interviews',content:{title:'인터뷰 일정',items:d.interviews.length?d.interviews.map(x=>({key:x.day+' '+x.time,value:x.applicantId+' · '+x.stateLabel})):[{key:'인터뷰',value:'기록 없음'}]}}
 ]};
}
