import {planDirectedLayers} from './directed-layer-model.mjs';
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const labels={healthy:'정상',degraded:'성능 저하',down:'장애',unknown:'관측 없음'};
export function normalizeServiceTopology(input){
 if(!exact(input,['title','services','links'])||!text(input.title,100)||!Array.isArray(input.services)||input.services.length<1||input.services.length>8||!Array.isArray(input.links)||input.links.length>56)throw new TypeError('Invalid topology snapshot');
 const services=new Map();
 for(const n of input.services){
  if(!exact(n,['id','label','status','note'])||!id(n.id)||services.has(n.id)||!text(n.label,80)||typeof n.status!=='string'||!Object.hasOwn(labels,n.status)||!text(n.note,160))throw new TypeError('Invalid service observation');
  services.set(n.id,{...n});
 }
 const keys=new Set(),links=[];
 for(const e of input.links){
  if(!exact(e,['from','to','status'])||!services.has(e.from)||!services.has(e.to)||e.from===e.to||!['observed','unknown'].includes(e.status)||keys.has(e.from+'>'+e.to))throw new TypeError('Invalid or duplicate topology link');
  keys.add(e.from+'>'+e.to);links.push({...e});
 }
 return {title:input.title,services:[...services.values()],links};
}
// Observed service dependencies can be cyclic; condense mutual reachability into
// deterministic groups. Do not change workflow draft cycle rejection.
export function planServiceTopology(input){
 const d=normalizeServiceTopology(input),ids=d.services.map(s=>s.id),reach=new Map();
 for(const start of ids){
  const found=new Set([start]),queue=[start];
  for(let i=0;i<queue.length;i++)for(const e of d.links)if(e.from===queue[i]&&!found.has(e.to)){found.add(e.to);queue.push(e.to);}
  reach.set(start,found);
 }
 const observedReach=new Map();
 for(const start of ids){
  const found=new Set([start]),queue=[start];
  for(let i=0;i<queue.length;i++)for(const e of d.links)if(e.status==='observed'&&e.from===queue[i]&&!found.has(e.to)){found.add(e.to);queue.push(e.to);}
  observedReach.set(start,found);
 }
 const groups=[],owner=new Map();
 for(const s of ids){
  if(owner.has(s))continue;
  const members=ids.filter(t=>reach.get(s).has(t)&&reach.get(t).has(s));
  const g={id:'group-'+groups.length,members,cyclic:members.length>1,confirmed:members.length>1&&members.every(a=>members.every(b=>observedReach.get(a).has(b)))};
  groups.push(g);for(const m of members)owner.set(m,g.id);
 }
 const groupLinks=[];
 for(const e of d.links){
  const from=owner.get(e.from),to=owner.get(e.to);
  if(from!==to&&!groupLinks.some(x=>x.from===from&&x.to===to))groupLinks.push({from,to});
 }
 const ordered=[];
 while(ordered.length<groups.length){
  const next=groups.find(g=>!ordered.some(x=>x.id===g.id)&&groupLinks.filter(e=>e.to===g.id).every(e=>ordered.some(x=>x.id===e.from)));
  if(!next)throw new TypeError('Condensation graph must be acyclic');
  ordered.push({...next,dependsOn:groupLinks.filter(e=>e.to===next.id).map(e=>e.from)});
 }
 const layout=planDirectedLayers(ordered);
 return {...layout,groups:ordered.map(g=>({...g,...layout.nodes.find(n=>n.id===g.id)})),links:d.links};
}
export function serviceTopologyRequest(input,{mode='light'}={}){
 const d=normalizeServiceTopology(input),p=planServiceTopology(d);
 if(!['light','dark'].includes(mode))throw new TypeError('Invalid mode');
 const relations=s=>d.links.filter(e=>e.from===s.id).map(e=>e.to+' ('+(e.status==='observed'?'관측':'미확인')+')').join(', ')||'연결 기록 없음';
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:'제공된 서비스 상태와 방향성 연결을 검토합니다. 장애 전파 및 원인을 추정하지 않습니다.',kpis:[{label:'서비스',value:String(d.services.length),unit:'개'},{label:'관측 장애',value:String(d.services.filter(s=>s.status==='down').length),unit:'개'},{label:'상태 미수집',value:String(d.services.filter(s=>s.status==='unknown').length),unit:'개'},{label:'가능 순환 그룹',value:String(p.groups.filter(g=>g.cyclic).length),unit:'개'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'topology-services',content:{title:'관측된 서비스 상태',items:d.services.map(s=>({key:s.label,value:labels[s.status]+' · '+s.note}))}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'topology-links',content:{title:'방향성 의존 관계',items:d.services.map(s=>({key:s.id,value:relations(s)}))}}
 ]};
}
