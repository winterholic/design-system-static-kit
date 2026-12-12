// Local formative quiz specimen, not an actual proctored exam or grading service.
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const fail=m=>{throw new TypeError(m)};
export function normalizeAssessment(input){
 if(!exact(input,['title','course','duration','elapsed','attempt','maxAttempts','state','questions','answers'])||!text(input.title,100)||!text(input.course,100)||!int(input.duration,30,7200)||!int(input.elapsed,0,input.duration)||!int(input.maxAttempts,1,5)||!int(input.attempt,1,input.maxAttempts)||!['draft','submitted','expired'].includes(input.state)||!Array.isArray(input.questions)||input.questions.length<1||input.questions.length>8||!Array.isArray(input.answers)||input.answers.length>8)fail('Invalid assessment snapshot');
 if(input.state==='draft'&&input.elapsed===input.duration||input.state==='expired'&&input.elapsed!==input.duration)fail('Invalid attempt time state');
 const questions=new Map(),answers=new Map();
 for(const q of input.questions){
  if(!exact(q,['id','prompt','points','options','correct','explanation'])||!id(q.id)||questions.has(q.id)||!text(q.prompt,300)||!int(q.points,1,100)||!Array.isArray(q.options)||q.options.length<2||q.options.length>6||!text(q.explanation,300))fail('Invalid question');
  const options=new Map();for(const o of q.options){if(!exact(o,['id','label'])||!id(o.id)||options.has(o.id)||!text(o.label,160))fail('Invalid answer option');options.set(o.id,{...o});}
  if(!options.has(q.correct))fail('Invalid correct option');
  questions.set(q.id,{...q,options:[...options.values()]});
 }
 for(const a of input.answers){if(!exact(a,['questionId','optionId'])||answers.has(a.questionId)||!questions.get(a.questionId)?.options.some(o=>o.id===a.optionId))fail('Invalid answer');answers.set(a.questionId,{...a});}
 return {...input,questions:[...questions.values()],answers:[...questions.keys()].filter(k=>answers.has(k)).map(k=>answers.get(k))};
}
export function planAssessment(input){
 const d=normalizeAssessment(input),answers=new Map(d.answers.map(a=>[a.questionId,a.optionId]));
 const rows=d.questions.map(q=>{
  const answer=answers.get(q.id)??null;
  const result=d.state==='draft'?null:answer===null?'unanswered':answer===q.correct?'correct':'incorrect';
  return {id:q.id,answer,result,earned:result===null?null:result==='correct'?q.points:0,points:q.points};
 });
 return {state:d.state,remaining:d.duration-d.elapsed,answered:d.answers.length,unanswered:d.questions.length-d.answers.length,possible:d.questions.reduce((a,q)=>a+q.points,0),score:d.state==='draft'?null:rows.reduce((a,r)=>a+r.earned,0),rows,canRetry:d.state!=='draft'&&d.attempt<d.maxAttempts};
}
// Explicit local time advance; never wall-clock time, never a real examination timer.
export function editAssessment(input,operation){
 const d=normalizeAssessment(input);
 if(exact(operation,['kind'])&&operation.kind==='retry'){
  if(d.state==='draft'||d.attempt>=d.maxAttempts)fail('재시험 한도 또는 진행 상태를 확인하세요.');
  return normalizeAssessment({...d,attempt:d.attempt+1,state:'draft',elapsed:0,answers:[]});
 }
 if(d.state!=='draft')fail('종료된 시험은 수정할 수 없습니다.');
 if(exact(operation,['kind','questionId','optionId'])&&operation.kind==='answer'){
  const q=d.questions.find(q=>q.id===operation.questionId);if(!q||!(operation.optionId===null||q.options.some(o=>o.id===operation.optionId)))fail('Invalid answer selection');
  const answers=d.answers.filter(a=>a.questionId!==q.id);if(operation.optionId!==null)answers.push({questionId:q.id,optionId:operation.optionId});
  return normalizeAssessment({...d,answers});
 }
 if(exact(operation,['kind','seconds'])&&operation.kind==='advance'&&int(operation.seconds,1,7200)){
  const elapsed=Math.min(d.duration,d.elapsed+operation.seconds);
  return normalizeAssessment({...d,elapsed,state:elapsed===d.duration?'expired':'draft'});
 }
 if(exact(operation,['kind','confirmUnanswered'])&&operation.kind==='submit'&&typeof operation.confirmUnanswered==='boolean'){
  if(d.answers.length!==d.questions.length&&!operation.confirmUnanswered)fail('미응답 문항을 확인하고 제출하세요.');
  return normalizeAssessment({...d,state:'submitted'});
 }
 fail('Invalid assessment operation');
}
export function assessmentPageRequest(input,{mode='light'}={}){
 const d=normalizeAssessment(input),p=planAssessment(d);if(!['light','dark'].includes(mode))fail('Invalid mode');
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:d.course+' · 합성 학습용 시험 · 실제 시험·성적 저장 없음',kpis:[{label:'시도',value:d.attempt+'/'+d.maxAttempts},{label:'응답',value:p.answered+'/'+d.questions.length},{label:'상태',value:({draft:'진행 중',submitted:'제출됨',expired:'시간 종료'}[d.state])},{label:'기록 점수',value:p.score===null?'미채점':p.score+'/'+p.possible}],},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'assessment-questions',content:{title:'시험 문항',items:d.questions.map((q,i)=>({key:String(i+1)+'번 · '+q.points+'점',value:q.prompt}))}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'assessment-progress',content:{title:'응답 및 결과',items:p.rows.map((r,i)=>({key:String(i+1)+'번',value:r.result===null?(r.answer?'응답함':'미응답'):({correct:'정답',incorrect:'오답',unanswered:'미응답'}[r.result])+' · '+r.earned+'/'+r.points+'점'}))}}
 ]};
}
