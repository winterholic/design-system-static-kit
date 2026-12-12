// EXP-02A internal adapter: observed/synthetic API trace, not a live HTTP client.
// Reuse the existing inspector, log viewer and page placement grammar.
const METHODS=['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'];
const EVENTS=Object.freeze({
 'request-started':['INFO','요청 시작'],
 'upstream-connected':['INFO','업스트림 연결'],
 'retry-scheduled':['WARN','재시도 예약'],
 'response-received':['INFO','응답 수신'],
 'timeout':['ERROR','응답 시간 초과'],
 'transport-error':['ERROR','전송 실패']
});
const closed=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k))&&keys.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(x);
const millis=x=>Number.isSafeInteger(x)&&x>=0&&x<=86400000;
const fail=msg=>{throw new TypeError(msg)};
const mask='[redacted]';

export function apiConsolePageRequest(input,{mode='light'}={}){
 if(!closed(input,['traceId','method','route','requestHeaders','outcome','events']))fail('Invalid trace input');
 if(!id(input.traceId)||!METHODS.includes(input.method)||typeof input.route!=='string'||input.route.length>180||!/^\/(?:[a-zA-Z0-9_-]+|\{[a-zA-Z][a-zA-Z0-9_-]*\})(?:\/(?:[a-zA-Z0-9_-]+|\{[a-zA-Z][a-zA-Z0-9_-]*\}))*$/.test(input.route))fail('Use bounded trace ID and route template without URL, query or fragment');
 if(!['light','dark'].includes(mode))fail('Invalid mode');
 // Accept header names only. The adapter never receives header values, bodies,
 // URLs with query strings, or raw log messages; never serialize secrets.
 if(!Array.isArray(input.requestHeaders)||input.requestHeaders.length>16)fail('Invalid header names');
 const headers=new Set();
 for(const h of input.requestHeaders){
  if(typeof h!=='string'||!/^[A-Za-z0-9-]{1,60}$/.test(h)||headers.has(h.toLowerCase()))fail('Invalid or duplicate header name');
  headers.add(h.toLowerCase());
 }
 const o=input.outcome;
 if(!closed(o,['kind','status','elapsedMs'])||!['pending','http','timeout','transport-error'].includes(o.kind))fail('Invalid outcome');
 if(o.kind==='http' ? !Number.isSafeInteger(o.status)||o.status<200||o.status>599||!millis(o.elapsedMs) : o.status!==null|| (o.kind==='pending'?o.elapsedMs!==null:!millis(o.elapsedMs)))fail('Outcome fields do not match status');
 if(!Array.isArray(input.events)||input.events.length>20)fail('Invalid events');
 const seen=new Set();let previous=-1;
 const logs=input.events.map(event=>{
  if(!closed(event,['id','elapsedMs','kind'])||!id(event.id)||seen.has(event.id)||!millis(event.elapsedMs)||event.elapsedMs<previous||!Object.hasOwn(EVENTS,event.kind)|| (o.elapsedMs!==null&&event.elapsedMs>o.elapsedMs))fail('Invalid, unordered or duplicate event');
  seen.add(event.id);previous=event.elapsedMs;
  const [level,message]=EVENTS[event.kind];return {id:event.id,time:'+'+event.elapsedMs+' ms',level,message};
 });
 const outcome=o.kind==='pending'?'응답 대기':o.kind==='timeout'?'시간 초과':o.kind==='transport-error'?'전송 실패':o.status<300?'성공':o.status<400?'리디렉션':o.status<500?'클라이언트 오류':'서버 오류';
 const elapsed=o.elapsedMs===null?'미확정':String(o.elapsedMs);
 const status=o.status===null?'없음':String(o.status);
 const components=[
  {purpose:'purpose:table.inspector',slot:'insights',id:'api-request',content:{title:'요청 정보',items:[{key:'메서드',value:input.method},{key:'경로 템플릿',value:input.route},{key:'추적 ID',value:input.traceId},...Array.from(headers).sort().map(key=>({key,value:mask}))]}},
  {purpose:'purpose:table.inspector',slot:'insights',id:'api-response',content:{title:'응답 정보',items:[{key:'결과',value:outcome},{key:'HTTP 상태',value:status},{key:'경과 시간',value:o.elapsedMs===null?'미확정':elapsed+' ms'},{key:'기록된 이벤트',value:logs.length?String(logs.length)+'건':'기록 없음'}]}}
 ];
 if(logs.length)components.push({purpose:'purpose:table.log-viewer',slot:'detail',id:'api-events',content:{title:'관측 이벤트',rows:logs}});
 return {purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,mode,
  content:{title:'API 요청 추적',description:'기록된 요청·응답 정보의 읽기 전용 견본 · 실제 HTTP 전송 없음',kpis:[{label:'결과',value:outcome},{label:'HTTP 상태',value:status},{label:'경과 시간',value:elapsed,...(o.elapsedMs===null?{}:{unit:'ms'})},{label:'이벤트',value:String(logs.length),unit:'건'}]},components};
}
