// Synthetic civic application specimen. Closed fields; no PII, real files or external submission.
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const fail=m=>{throw new TypeError(m)};
const categories={facility:'시설 이용',certificate:'확인서 발급'};
const channels={online:'온라인',visit:'방문'};
const documents={form:'신청서 견본',proof:'증빙 서류 견본',consent:'동의 확인 견본'};
const states={draft:'작성 중',correction:'보완 요청 기록',submitted:'제출 견본',completed:'처리 완료 기록'};
const docStates={missing:'미준비',ready:'준비 확인',correction:'보완 필요'};
const known=(map,k)=>typeof k==='string'&&Object.hasOwn(map,k);
export function normalizeCivicApplication(input){
 if(!exact(input,['title','reference','access','state','category','channel','documents'])||input.title!=='합성 시민 서비스 신청'||typeof input.reference!=='string'||!/^DEMO-[0-9]{3}$/.test(input.reference)||!['editable','read-only'].includes(input.access)||!known(states,input.state)||!(input.category===null||known(categories,input.category))||!(input.channel===null||known(channels,input.channel))||!Array.isArray(input.documents)||input.documents.length!==3)fail('Invalid synthetic application snapshot');
 const rows=new Map();
 for(const d of input.documents){
  if(!exact(d,['id','state'])||!known(documents,d.id)||rows.has(d.id)||!known(docStates,d.state))fail('Invalid document checklist');
  if(input.state==='draft'&&d.state==='correction')fail('Correction requires recorded review state');
  rows.set(d.id,{...d});
 }
 const ordered=Object.keys(documents).map(k=>rows.get(k));
 if(['submitted','completed'].includes(input.state)&&(input.category===null||input.channel===null||ordered.some(d=>d.state!=='ready')))fail('Submitted record requires complete application');
 return {...input,documents:ordered};
}
export function planCivicApplication(input){
 const d=normalizeCivicApplication(input);
 const fields=[{id:'category',label:'신청 유형',display:d.category===null?'미선택':categories[d.category],ready:d.category!==null},{id:'channel',label:'희망 처리 방식',display:d.channel===null?'미선택':channels[d.channel],ready:d.channel!==null}];
 const checklist=d.documents.map(x=>({...x,label:documents[x.id],display:docStates[x.state]}));
 const blockers=[...fields.filter(f=>!f.ready).map(f=>f.label+' 미선택'),...checklist.filter(x=>x.state!=='ready').map(x=>x.label+' · '+x.display)];
 return {state:d.state,stateLabel:states[d.state],fields,checklist,readyCount:checklist.filter(x=>x.state==='ready').length,correctionCount:checklist.filter(x=>x.state==='correction').length,blockers,editable:d.access==='editable'&&['draft','correction'].includes(d.state),canSubmit:d.access==='editable'&&['draft','correction'].includes(d.state)&&blockers.length===0};
}
// All changes are local; no review outcome, real upload, or receipt is invented.
export function editCivicApplication(input,operation){
 const d=normalizeCivicApplication(input),p=planCivicApplication(d);
 if(!p.editable)fail('읽기 전용 또는 종료된 기록입니다.');
 if(exact(operation,['kind','field','value'])&&operation.kind==='field'){
  const {field,value}=operation;
  if(!['category','channel'].includes(field)||!(value===null||known(field==='category'?categories:channels,value)))fail('Invalid field selection');
  return normalizeCivicApplication({...d,[field]:value});
 }
 if(exact(operation,['kind','id','ready'])&&operation.kind==='document'&&known(documents,operation.id)&&typeof operation.ready==='boolean'){
  return normalizeCivicApplication({...d,documents:d.documents.map(x=>x.id===operation.id?{...x,state:operation.ready?'ready':'missing'}:x)});
 }
 if(exact(operation,['kind','confirmed'])&&operation.kind==='submit'&&typeof operation.confirmed==='boolean'){
  if(p.blockers.length)fail('필수 입력 및 서류 준비 상태를 확인하세요.');
  if(!operation.confirmed)fail('모의 제출 확인이 필요합니다.');
  return normalizeCivicApplication({...d,state:'submitted'});
 }
 fail('Invalid application operation');
}
export function civicPageRequest(input,{mode='light'}={}){
 const d=normalizeCivicApplication(input),p=planCivicApplication(d);if(!['light','dark'].includes(mode))fail('Invalid mode');
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:d.reference+' · '+(d.access==='read-only'?'읽기 전용':'로컬 작성 견본')+' · 실제 행정 접수 없음',kpis:[{label:'원본 상태',value:p.stateLabel},{label:'입력 완료',value:p.fields.filter(f=>f.ready).length+'/2'},{label:'준비 확인',value:p.readyCount+'/3'},{label:'보완 필요',value:String(p.correctionCount),unit:'건'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'civic-fields',content:{title:'신청 정보 및 단계',items:p.fields.map(f=>({key:f.label,value:f.display}))}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'civic-documents',content:{title:'필수 서류 및 처리 현황',items:[...p.checklist.map(x=>({key:x.label,value:x.display})),{key:'처리 상태',value:p.stateLabel}]}}
 ]};
}
