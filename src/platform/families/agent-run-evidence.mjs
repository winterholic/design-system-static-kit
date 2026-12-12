// EXP-03A internal snapshot contract. No tool execution, network access or approval side effects.
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(v);
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const bounded=(a,min,max)=>Array.isArray(a)&&a.length>=min&&a.length<=max;
const fail=m=>{throw new TypeError(m)};
const labels=Object.freeze({pending:'대기',awaiting:'승인 대기',approved:'승인됨 · 실행 전',running:'실행 중',completed:'완료',failed:'실패',rejected:'거부',cancelled:'취소'});
export function normalizeAgentRun(input){
 if(!exact(input,['title','model','steps','events','messages','sources','attachments'])||!text(input.title,100)||!text(input.model,80)||!bounded(input.steps,1,8)||!bounded(input.events,0,20)||!bounded(input.messages,1,8)||!bounded(input.sources,0,8)||!bounded(input.attachments,0,8))fail('Invalid run snapshot');
 const steps=new Map();
 for(const s of input.steps){
  if(!exact(s,['id','label','dependsOn','approval'])||!id(s.id)||steps.has(s.id)||!text(s.label,80)||typeof s.approval!=='boolean'||!bounded(s.dependsOn,0,7)||new Set(s.dependsOn).size!==s.dependsOn.length||s.dependsOn.some(d=>!steps.has(d)))fail('Invalid or non-topological step dependency');
  steps.set(s.id,{id:s.id,label:s.label,dependsOn:[...s.dependsOn],approval:s.approval,state:'pending'});
 }
 const eventIds=new Set();let last=-1;
 const events=input.events.map(e=>{
  if(!exact(e,['id','stepId','at','kind','summary'])||!id(e.id)||eventIds.has(e.id)||!steps.has(e.stepId)||!Number.isSafeInteger(e.at)||e.at<0||e.at<last||e.at>86400000||!text(e.summary,240))fail('Invalid event');
  const step=steps.get(e.stepId),previous=step.state,ready=step.dependsOn.every(d=>steps.get(d).state==='completed');
  const next=e.kind;
  const allowed=next==='awaiting'?step.approval&&previous==='pending'&&ready:
   next==='approved'||next==='rejected'?previous==='awaiting':
   next==='running'?ready&&(step.approval?previous==='approved':previous==='pending'):
   next==='completed'||next==='failed'?previous==='running':
   next==='cancelled'?['pending','awaiting','approved','running'].includes(previous):false;
  if(!allowed)fail('Invalid step transition: '+step.id+' '+previous+' -> '+next);
  step.state=next;last=e.at;eventIds.add(e.id);return {...e};
 });
 const sourceIds=new Set(),attachmentIds=new Set(),messageIds=new Set();
 const sources=input.sources.map(s=>{
  if(!exact(s,['id','title','locator','excerpt'])||!id(s.id)||sourceIds.has(s.id)||!text(s.title,100)||!text(s.locator,100)||!text(s.excerpt,240))fail('Invalid source');
  sourceIds.add(s.id);return {...s};
 });
 const attachments=input.attachments.map(a=>{
  if(!exact(a,['id','name','status'])||!id(a.id)||attachmentIds.has(a.id)||!text(a.name,100)||!['available','unavailable'].includes(a.status))fail('Invalid attachment');
  attachmentIds.add(a.id);return {...a};
 });
 const messages=input.messages.map(m=>{
  if(!exact(m,['id','role','text','sourceIds','attachmentIds'])||!id(m.id)||messageIds.has(m.id)||!['user','assistant'].includes(m.role)||!text(m.text,400)||!bounded(m.sourceIds,0,8)||!bounded(m.attachmentIds,0,8)||new Set(m.sourceIds).size!==m.sourceIds.length||new Set(m.attachmentIds).size!==m.attachmentIds.length||m.sourceIds.some(s=>!sourceIds.has(s))||m.attachmentIds.some(a=>!attachmentIds.has(a))||(m.role==='user'&&m.sourceIds.length))fail('Invalid message reference');
  messageIds.add(m.id);return {...m,sourceIds:[...m.sourceIds],attachmentIds:[...m.attachmentIds]};
 });
 const ordered=[...steps.values()],states=ordered.map(s=>s.state);
 // Preserve simultaneous nonterminal states, instead of masking an active branch with a failure elsewhere.
 const status=states.every(s=>s==='completed')?'completed':states.includes('running')?'running':states.includes('awaiting')?'awaiting':states.includes('failed')?'failed':states.includes('rejected')?'rejected':states.includes('cancelled')?'cancelled':states.includes('approved')?'approved':'pending';
 return {title:input.title,model:input.model,steps:ordered,events,messages,sources,attachments,status};
}
export function agentRunPageRequest(input,{mode='light'}={}){
 const d=normalizeAgentRun(input);if(!['light','dark'].includes(mode))fail('Invalid mode');
 const cited=new Set(d.messages.flatMap(m=>m.sourceIds)),sourceById=new Map(d.sources.map(s=>[s.id,s])),attachmentById=new Map(d.attachments.map(a=>[a.id,a]));
 const conversation=d.messages.map(m=>({key:m.role==='user'?'사용자':'AI 응답',value:m.text+(m.role==='assistant'?(m.sourceIds.length?' · 인용: '+m.sourceIds.map(s=>sourceById.get(s).title+' ['+s+']').join(', '):' · 연결된 출처 없음'):'')+(m.attachmentIds.length?' · 첨부: '+m.attachmentIds.map(a=>attachmentById.get(a).name+' ('+(attachmentById.get(a).status==='available'?'제공됨':'사용 불가')+')').join(', '):'')}));
 const evidence=[...d.steps.map(s=>({key:s.label,value:labels[s.state]+(s.dependsOn.length?' · 선행: '+s.dependsOn.join(', '):'')})),...d.sources.filter(s=>cited.has(s.id)).map(s=>({key:'인용 ['+s.id+'] '+s.title,value:s.locator+' · '+s.excerpt}))];
 if(!cited.size)evidence.push({key:'출처',value:'연결된 출처 없음'});
 const components=[
  {purpose:'purpose:table.inspector',slot:'insights',id:'agent-conversation',content:{title:'대화 기록 · '+d.model,items:conversation}},
  {purpose:'purpose:table.inspector',slot:'insights',id:'agent-evidence',content:{title:'실행 단계와 연결 근거',items:evidence}}
 ];
 if(d.events.length)components.push({purpose:'purpose:table.log-viewer',slot:'detail',id:'agent-events',content:{title:'기록된 실행 이벤트',rows:d.events.map(e=>({id:e.id,time:'+'+e.at+' ms',level:e.kind==='failed'?'ERROR':['rejected','cancelled'].includes(e.kind)?'WARN':'INFO',message:e.stepId+' · '+labels[e.kind]+' · '+e.summary}))}});
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:'합성 또는 제공된 기록의 읽기 전용 검토 · 실제 모델/도구 호출 없음',kpis:[{label:'실행 상태',value:labels[d.status]},{label:'완료 단계',value:d.steps.filter(s=>s.state==='completed').length+'/'+d.steps.length},{label:'실패·거부·취소',value:String(d.steps.filter(s=>['failed','rejected','cancelled'].includes(s.state)).length)},{label:'연결 출처',value:String(cited.size),unit:'개'}]},components};
}
