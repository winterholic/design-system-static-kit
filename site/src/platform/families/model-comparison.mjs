// Same prompt snapshot, independent model observations; no inferred quality winner.
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const text=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
const metric=v=>v===null||Number.isSafeInteger(v)&&v>=0&&v<=100000000;
export function normalizeModelComparison(input){
 if(!exact(input,['title','prompt','responses'])||!text(input.title,100)||!text(input.prompt,400)||!Array.isArray(input.responses)||input.responses.length!==2)throw new TypeError('Exactly two responses to one prompt required');
 const ids=new Set();
 const responses=input.responses.map(r=>{
  if(!exact(r,['id','model','status','answer','elapsedMs','outputTokens','sourceCount'])||typeof r.id!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(r.id)||ids.has(r.id)||!text(r.model,80)||!['completed','failed','pending','cancelled'].includes(r.status)||![r.elapsedMs,r.outputTokens,r.sourceCount].every(metric))throw new TypeError('Invalid response observation');
  if(r.status==='completed'?!text(r.answer,400):r.answer!==null)throw new TypeError('Answer must match observed completion');
  if(r.status==='pending'&&[r.elapsedMs,r.outputTokens,r.sourceCount].some(v=>v!==null))throw new TypeError('Pending metrics must be unknown');
  ids.add(r.id);return {...r};
 });
 return {title:input.title,prompt:input.prompt,responses};
}
export function modelComparisonRequest(input,{mode='light'}={}){
 const d=normalizeModelComparison(input);if(!['light','dark'].includes(mode))throw new TypeError('Invalid mode');
 const status={completed:'완료',failed:'실패',pending:'대기',cancelled:'취소'};
 const metric=(v,unit)=>v===null?'기록 없음':String(v)+unit;
 const items=d.responses.map(r=>({purpose:'purpose:table.inspector',slot:'insights',id:'compare-'+r.id,content:{title:r.model,items:[{key:'동일 입력',value:d.prompt},{key:'기록 상태',value:status[r.status]},{key:'응답',value:r.answer??'완료 응답 없음'},{key:'경과 시간',value:metric(r.elapsedMs,' ms')},{key:'출력 토큰',value:metric(r.outputTokens,'개')},{key:'연결 출처',value:metric(r.sourceCount,'개')}]}}));
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:'동일 입력의 관측 응답 비교 · 미측정 값은 0이 아님 · 품질 우열 자동 판정 없음',kpis:[{label:'비교 모델',value:'2',unit:'개'},{label:'완료 응답',value:String(d.responses.filter(r=>r.status==='completed').length),unit:'개'},{label:'실패·취소',value:String(d.responses.filter(r=>['failed','cancelled'].includes(r.status)).length),unit:'개'},{label:'시간 기록',value:String(d.responses.filter(r=>r.elapsedMs!==null).length),unit:'개'}]},components:items};
}
export const comparisonFixture={title:'동일 입력 응답 비교',prompt:'제공된 문서에서 변경 전 확인 사항을 요약해 줘.',responses:[{id:'a',model:'합성 모델 A',status:'completed',answer:'변경 전에 승인 기록을 확인해야 합니다.',elapsedMs:820,outputTokens:22,sourceCount:1},{id:'b',model:'합성 모델 B',status:'failed',answer:null,elapsedMs:1200,outputTokens:null,sourceCount:null}]};
