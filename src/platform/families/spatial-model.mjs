// Local schematic coordinates, not geographic coordinates or routing.
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(x);
const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const states={seat:['available','reserved','unavailable'],location:['open','closed','unknown'],facility:['healthy','warning','fault','unknown']};
const labels={available:'선택 가능',reserved:'예약됨',unavailable:'사용 불가',open:'운영 중',closed:'운영 종료',unknown:'관측 없음',healthy:'정상',warning:'경고',fault:'장애'};
export function normalizeSpatial(input){
 if(!exact(input,['kind','title','width','height','points','routes','selectionLimit'])||typeof input.kind!=='string'||!Object.hasOwn(states,input.kind)||!text(input.title,100)||!int(input.width,2,12)||!int(input.height,2,10)||!Array.isArray(input.points)||input.points.length>24||!Array.isArray(input.routes)||input.routes.length>4||!int(input.selectionLimit,1,input.kind==='seat'?4:1))throw new TypeError('Invalid spatial bounds');
 if(input.kind!=='location'&&input.routes.length)throw new TypeError('Only location layouts have routes');
 const byId=new Map(),coords=new Set();
 for(const p of input.points){
  if(!exact(p,['id','label','x','y','status','accessible','note'])||!id(p.id)||byId.has(p.id)||!text(p.label,80)||!text(p.note,160)||!states[input.kind].includes(p.status)||(p.accessible!==null&&typeof p.accessible!=='boolean'))throw new TypeError('Invalid spatial point');
  const missing=p.x===null&&p.y===null;
  if(missing?input.kind==='seat':!int(p.x,0,input.width-1)||!int(p.y,0,input.height-1))throw new TypeError('Invalid coordinate');
  const key=p.x+','+p.y;
  if(!missing&&coords.has(key))throw new TypeError('Duplicate coordinate');
  if(!missing)coords.add(key);byId.set(p.id,{...p});
 }
 const routeIds=new Set(),routes=[];
 for(const r of input.routes){
  if(!exact(r,['id','label','status','pointIds'])||!id(r.id)||routeIds.has(r.id)||!text(r.label,80)||!['recorded','unknown'].includes(r.status)||!Array.isArray(r.pointIds)||r.pointIds.length<2||r.pointIds.length>12||new Set(r.pointIds).size!==r.pointIds.length||r.pointIds.some(x=>!byId.has(x)||byId.get(x).x===null))throw new TypeError('Invalid recorded route');
  routeIds.add(r.id);routes.push({...r,pointIds:[...r.pointIds]});
 }
 return {kind:input.kind,title:input.title,width:input.width,height:input.height,selectionLimit:input.selectionLimit,points:[...byId.values()],routes};
}
export function planSpatial(input){
 const d=normalizeSpatial(input),byId=new Map(d.points.map(p=>[p.id,p]));
 const points=d.points.map(p=>({...p,statusLabel:labels[p.status],positionLabel:p.x===null?'좌표 없음':d.kind==='seat'?(p.y+1)+'행 '+(p.x+1)+'열':'격자 '+(p.x+1)+', '+(p.y+1)}));
 return {...d,points,routes:d.routes.map(r=>({...r,coordinates:r.pointIds.map(id=>{const p=byId.get(id);return [p.x+.5,p.y+.5];})}))};
}
// Selection only. Reservation/availability records never mutate.
export function toggleSpatialSelection(input,current,pointId){
 const d=normalizeSpatial(input),byId=new Map(d.points.map(p=>[p.id,p]));
 const allowed=p=>p&&(d.kind!=='seat'||p.status==='available');
 if(!Array.isArray(current)||current.length>d.selectionLimit||new Set(current).size!==current.length||current.some(x=>!allowed(byId.get(x)))||!allowed(byId.get(pointId)))throw new TypeError('선택할 수 없는 항목입니다.');
 if(current.includes(pointId))return current.filter(x=>x!==pointId);
 if(d.kind!=='seat')return [pointId];
 if(current.length>=d.selectionLimit)throw new TypeError('선택 한도를 초과했습니다.');
 return [...current,pointId];
}
export function spatialPageRequest(input,{mode='light'}={}){
 const d=planSpatial(input);if(!['light','dark'].includes(mode))throw new TypeError('Invalid mode');
 const items=d.points.map(p=>({key:p.label,value:p.statusLabel+' · '+p.positionLabel+' · '+p.note}));
 const relation=d.kind==='facility'?[{key:'경고 설비',value:String(d.points.filter(p=>p.status==='warning').length)+'개'},{key:'장애 설비',value:String(d.points.filter(p=>p.status==='fault').length)+'개'},{key:'상태 미수집',value:String(d.points.filter(p=>p.status==='unknown').length)+'개'}]:d.kind==='seat'?[{key:'선택 한도',value:d.selectionLimit+'석'},{key:'접근 가능 표시',value:d.points.filter(p=>p.accessible===true).length+'석'},{key:'예약',value:'로컬 선택 견본 · 실제 예약 없음'}]:d.routes.map(r=>({key:r.label,value:(r.status==='recorded'?'기록된 경로':'미확인 경로')+' · '+r.pointIds.map(id=>d.points.find(p=>p.id===id).label).join(' → ')}));
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:'합성 격자 좌표 · 실제 지도, 위치 조회, 예약 또는 길찾기 없음',kpis:[{label:d.kind==='seat'?'좌석':d.kind==='facility'?'설비':'장소',value:String(d.points.length),unit:'개'},{label:d.kind==='seat'?'선택 가능':d.kind==='facility'?'정상':'운영 중',value:String(d.points.filter(p=>p.status===(d.kind==='seat'?'available':d.kind==='facility'?'healthy':'open')).length),unit:'개'},{label:'좌표 없음',value:String(d.points.filter(p=>p.x===null).length),unit:'개'},{label:d.kind==='seat'?'예약됨':d.kind==='facility'?'장애':'경로 기록',value:String(d.kind==='seat'?d.points.filter(p=>p.status==='reserved').length:d.kind==='facility'?d.points.filter(p=>p.status==='fault').length:d.routes.length),unit:'개'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'spatial-layout',content:{title:d.kind==='seat'?'좌석 배치':d.kind==='facility'?'설비 배치':'위치 배치',items:items.length?items:[{key:'기록',value:'등록된 위치 없음'}]}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'spatial-details',content:{title:d.kind==='seat'?'좌석 선택 정보':d.kind==='facility'?'설비 관측 요약':'경로 및 위치 정보',items:relation.length?relation:[{key:'경로',value:'경로 기록 없음'}]}}
 ]};
}
