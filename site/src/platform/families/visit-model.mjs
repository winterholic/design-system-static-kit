// Synthetic visit/appointment records, never real patient identity or clinical interpretation.
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const fail=m=>{throw new TypeError(m)};
const day=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x)&&!Number.isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const time=x=>typeof x==='string'&&/^\d\d:\d\d$/.test(x)&&+x.slice(0,2)<24&&+x.slice(3)<60;
const visitKinds={consultation:'진료 방문',followup:'재방문',screening:'검진 방문'};
const appointmentStates={scheduled:'예약됨',completed:'방문 완료',cancelled:'예약 취소',missed:'미방문'};
const metrics={temperature:{label:'체온',unit:'℃',scale:10,min:0,max:1000},pulse:{label:'맥박',unit:'회/분',scale:1,min:0,max:1000},weight:{label:'체중',unit:'kg',scale:10,min:0,max:10000}};
const known=(map,k)=>typeof k==='string'&&Object.hasOwn(map,k);
export function normalizeVisits(input){
 if(!exact(input,['title','subject','access','visits','appointments'])||input.title!=='합성 방문 기록'||!/^DEMO-[0-9]{3}$/.test(input.subject)||typeof input.subject!=='string'||!['full','restricted'].includes(input.access)||!Array.isArray(input.visits)||input.visits.length>8||!Array.isArray(input.appointments)||input.appointments.length>8)fail('Invalid synthetic visit snapshot');
 const visits=new Map(),appointments=new Map();
 for(const v of input.visits){
  if(!exact(v,['id','day','kind','measurements'])||!id(v.id)||visits.has(v.id)||!day(v.day)||!known(visitKinds,v.kind)||!Array.isArray(v.measurements)||v.measurements.length>3)fail('Invalid visit');
  const seen=new Set(),measurements=v.measurements.map(m=>{
   if(!exact(m,['kind','state','value'])||!known(metrics,m.kind)||seen.has(m.kind)||!['recorded','missing','withheld'].includes(m.state))fail('Invalid measurement');
   const def=metrics[m.kind];if(m.state==='recorded'?!int(m.value,def.min,def.max):m.value!==null)fail('Invalid measurement value');
   // Restricted records must not contain values anywhere, including exported JSON.
   if(input.access==='restricted'&&m.state==='recorded')fail('Restricted snapshot cannot contain recorded measurements');
   seen.add(m.kind);return {...m};
  });
  visits.set(v.id,{...v,measurements});
 }
 const linked=new Set();
 for(const a of input.appointments){
  if(!exact(a,['id','day','time','kind','state','visitId'])||!id(a.id)||appointments.has(a.id)||!day(a.day)||!time(a.time)||!known(visitKinds,a.kind)||!known(appointmentStates,a.state))fail('Invalid appointment');
  if(a.state==='completed'){
   const v=visits.get(a.visitId);if(!v||v.day!==a.day||v.kind!==a.kind||linked.has(v.id))fail('Invalid linked completed visit');linked.add(v.id);
  }else if(a.visitId!==null)fail('Only completed appointment can link a visit');
  appointments.set(a.id,{...a});
 }
 return {title:input.title,subject:input.subject,access:input.access,visits:[...visits.values()],appointments:[...appointments.values()]};
}
export function maskVisitSnapshot(input){
 const d=normalizeVisits(input);return normalizeVisits({...d,access:'restricted',visits:d.visits.map(v=>({...v,measurements:v.measurements.map(m=>m.state==='recorded'?{kind:m.kind,state:'withheld',value:null}:m)}))});
}
export function planVisits(input){
 const d=normalizeVisits(input),visits=d.visits.map(v=>({...v,kindLabel:visitKinds[v.kind],measurements:v.measurements.map(m=>{
  const def=metrics[m.kind];return {...m,label:def.label,display:m.state==='recorded'?(m.value/def.scale).toFixed(def.scale===10?1:0)+' '+def.unit:m.state==='withheld'?'접근 제한':'미측정'};
 })})).sort((a,b)=>a.day===b.day?(a.id<b.id?-1:a.id>b.id?1:0):a.day>b.day?-1:1);
 const appointments=d.appointments.map(a=>({...a,kindLabel:visitKinds[a.kind],stateLabel:appointmentStates[a.state]})).sort((a,b)=>(a.day+a.time)<(b.day+b.time)?-1:(a.day+a.time)>(b.day+b.time)?1:a.id<b.id?-1:a.id>b.id?1:0);
 return {...d,visits,appointments,counts:{visits:visits.length,scheduled:appointments.filter(a=>a.state==='scheduled').length,missing:visits.flatMap(v=>v.measurements).filter(m=>m.state==='missing').length,withheld:visits.flatMap(v=>v.measurements).filter(m=>m.state==='withheld').length}};
}
export function visitPageRequest(input,{mode='light'}={}){
 const d=planVisits(input);if(!['light','dark'].includes(mode))fail('Invalid mode');
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:d.subject+' · '+(d.access==='restricted'?'측정값 제한':'합성 측정값')+' · 실제 개인정보·진단·예약 처리 없음',kpis:[{label:'방문 기록',value:String(d.counts.visits),unit:'건'},{label:'예약됨',value:String(d.counts.scheduled),unit:'건'},{label:'미측정',value:String(d.counts.missing),unit:'건'},{label:'접근 제한',value:String(d.counts.withheld),unit:'건'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'visit-history',content:{title:'방문 기록',items:d.visits.length?d.visits.map(v=>({key:v.day+' · '+v.kindLabel,value:v.measurements.length?v.measurements.map(m=>m.label+' '+m.display).join(' / '):'측정 기록 없음'})):[{key:'방문',value:'기록 없음'}]}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'visit-appointments',content:{title:'진료 일정',items:d.appointments.length?d.appointments.map(a=>({key:a.day+' '+a.time,value:a.kindLabel+' · '+a.stateLabel})):[{key:'예약',value:'기록 없음'}]}}
 ]};
}
