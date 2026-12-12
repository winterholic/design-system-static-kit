// EXP-09/10: bounded authored creative and scientific specimens. No remote media or execution.
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const text=(x,n=80)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
const num=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const fail=m=>{throw new TypeError(m)};
const labels={waveform:'오디오 파형',layers:'레이어 편집',inventory:'게임 인벤토리',portfolio:'작품 전시',interval:'측정 범위 비교',boxplot:'분포 요약',matrix:'관측 행렬'};
const tones=['action','info','warning','success'];
export function normalizeExpression(input){
 if(!exact(input,['kind','title','data'])||!Object.hasOwn(labels,input.kind)||!text(input.title,100))fail('Invalid expression snapshot');
 const {kind,title,data:d}=input;
 const rows=(a,min,max,validate)=>{if(!Array.isArray(a)||a.length<min||a.length>max)fail('Invalid row count');const seen=new Set();return a.map(x=>{if(!validate(x)||!id(x.id)||seen.has(x.id))fail('Invalid or duplicate row');seen.add(x.id);return {...x};});};
 let data;
 if(kind==='waveform'){
  if(!exact(d,['duration','samples','position'])||!num(d.duration,1,3600)||!num(d.position,0,d.duration)||!Array.isArray(d.samples)||d.samples.length>128||(d.samples.length!==0&&d.samples.length<8)||d.samples.some(x=>!num(x,0,100)))fail('Invalid waveform');
  data={duration:d.duration,samples:[...d.samples],position:d.position};
 }else if(kind==='layers'){
  if(!exact(d,['layers']))fail('Invalid layers');
  data={layers:rows(d.layers,0,8,x=>exact(x,['id','label','x','y','w','h','tone','visible','locked'])&&text(x.label)&&num(x.x,0,99)&&num(x.y,0,99)&&num(x.w,1,100-x.x)&&num(x.h,1,100-x.y)&&tones.includes(x.tone)&&typeof x.visible==='boolean'&&typeof x.locked==='boolean')};
 }else if(kind==='inventory'){
  if(!exact(d,['capacity','items'])||!num(d.capacity,1,24))fail('Invalid inventory capacity');
  const items=rows(d.items,0,d.capacity,x=>exact(x,['id','label','slot','quantity','rarity'])&&text(x.label)&&num(x.slot,1,d.capacity)&&num(x.quantity,1,999)&&['common','rare','unique'].includes(x.rarity));
  if(new Set(items.map(x=>x.slot)).size!==items.length)fail('Duplicate slot');data={capacity:d.capacity,items};
 }else if(kind==='portfolio'){
  if(!exact(d,['works']))fail('Invalid portfolio');
  data={works:rows(d.works,0,8,x=>exact(x,['id','label','description','year','ratio','tone'])&&text(x.label)&&text(x.description,180)&&num(x.year,1900,2100)&&['wide','square','tall'].includes(x.ratio)&&tones.includes(x.tone))};
 }else if(kind==='interval'){
  if(!exact(d,['unit','rows'])||!text(d.unit,16))fail('Invalid interval unit');
  data={unit:d.unit,rows:rows(d.rows,0,8,x=>exact(x,['id','label','low','value','high'])&&text(x.label)&&((x.low===null&&x.value===null&&x.high===null)||(num(x.low,-100000,100000)&&num(x.value,x.low,100000)&&num(x.high,x.value,100000))))};
 }else if(kind==='boxplot'){
  if(!exact(d,['unit','groups'])||!text(d.unit,16))fail('Invalid distribution unit');
  data={unit:d.unit,groups:rows(d.groups,0,8,x=>exact(x,['id','label','samples'])&&text(x.label)&&Array.isArray(x.samples)&&x.samples.length<=64&&x.samples.every(v=>num(v,-100000,100000))).map(x=>({...x,samples:[...x.samples]}))};
 }else{
  if(!exact(d,['unit','columns','rows'])||!text(d.unit,16))fail('Invalid matrix');
  const columns=rows(d.columns,1,6,x=>exact(x,['id','label'])&&text(x.label));
  data={unit:d.unit,columns,rows:rows(d.rows,0,8,x=>exact(x,['id','label','values'])&&text(x.label)&&Array.isArray(x.values)&&x.values.length===columns.length&&x.values.every(v=>v===null||num(v,-100000,100000))).map(x=>({...x,values:[...x.values]}))};
 }
 return {kind,title,data};
}
function quantile(a,p){const i=(a.length-1)*p,l=Math.floor(i);return a[l]+(a[Math.ceil(i)]-a[l])*(i-l);}
export function planExpression(input){
 const d=normalizeExpression(input),x=d.data;
 if(d.kind==='boxplot')return x.groups.map(g=>{const a=[...g.samples].sort((a,b)=>a-b);return {id:g.id,label:g.label,count:a.length,low:a.length?a[0]:null,q1:a.length?quantile(a,.25):null,value:a.length?quantile(a,.5):null,q3:a.length?quantile(a,.75):null,high:a.length?a.at(-1):null};});
 if(d.kind==='interval')return x.rows.map(r=>({...r}));
 if(d.kind==='matrix')return x.rows.map(r=>({...r,values:[...r.values]}));
 return [];
}
export function editExpression(input,op){
 const d=normalizeExpression(input),x=d.data;
 if(d.kind==='waveform'&&exact(op,['kind','position'])&&op.kind==='seek'&&num(op.position,0,x.duration)&&x.samples.length)return normalizeExpression({...d,data:{...x,position:op.position}});
 if(d.kind==='layers'&&exact(op,['kind','id'])&&['toggle','raise','lower'].includes(op.kind)){
  const i=x.layers.findIndex(l=>l.id===op.id),layers=x.layers.map(l=>({...l}));if(i<0||layers[i].locked)fail('잠긴 레이어 또는 잘못된 선택');
  if(op.kind==='toggle')layers[i].visible=!layers[i].visible;
  else {const j=i+(op.kind==='raise'?1:-1);if(j<0||j>=layers.length||layers[j].locked)fail('레이어 이동 불가');[layers[i],layers[j]]=[layers[j],layers[i]];}
  return normalizeExpression({...d,data:{layers}});
 }
 fail('Unsupported expression operation');
}
export function expressionPageRequest(input,{mode='light'}={}){
 const d=normalizeExpression(input),x=d.data,p=planExpression(d);
 if(!['light','dark'].includes(mode))fail('Invalid mode');
 let items=[];
 if(d.kind==='waveform')items=[{key:'길이',value:x.duration+'초'},{key:'표본',value:x.samples.length+'개'},{key:'재생 위치 견본',value:x.position+'초'}];
 else if(d.kind==='layers')items=x.layers.map(r=>({key:r.label,value:(r.visible?'표시':'숨김')+' · '+(r.locked?'잠김':'편집 가능')}));
 else if(d.kind==='inventory')items=x.items.map(r=>({key:r.label,value:r.quantity+'개 · 슬롯 '+r.slot}));
 else if(d.kind==='portfolio')items=x.works.map(r=>({key:r.label,value:String(r.year)+' · '+r.ratio}));
 else if(d.kind==='matrix')items=p.map(r=>({key:r.label,value:r.values.map(v=>v===null?'미수집':String(v)).join(' / ')}));
 else items=p.map(r=>({key:r.label,value:r.value===null?'미수집':r.low+' – '+r.value+' – '+r.high+' '+x.unit}));
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:labels[d.kind]+' · 합성 데이터 기반 로컬 견본',kpis:[{label:'유형',value:labels[d.kind]},{label:'기록',value:String(items.length)},{label:'원본',value:'합성'},{label:'작동 범위',value:'로컬'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'expression-primary',content:{title:labels[d.kind],items:items.length?items:[{key:'기록',value:'기록 없음'}]}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'expression-detail',content:{title:'데이터 및 상세',items:[{key:'단위',value:x.unit??'해당 없음'},{key:'출력',value:'결정론적 견본'},{key:'외부 서비스',value:'사용하지 않음'}]}}
 ]};
}
