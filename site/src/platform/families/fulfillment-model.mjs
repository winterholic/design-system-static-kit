// Recorded fulfillment facts only: quantities and refund evidence, no carrier or payment calls.
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const fail=m=>{throw new TypeError(m)};
const shipmentLabels={packed:'포장 완료',shipped:'배송 중',delivered:'배송 완료',lost:'분실 기록'};
const returnLabels={requested:'반품 요청',received:'회수 완료',refunded:'환불 기록',rejected:'반품 거절'};
export function normalizeFulfillment(input){
 if(!exact(input,['title','orderId','items','shipments','returns'])||!text(input.title,100)||!id(input.orderId)||!Array.isArray(input.items)||input.items.length<1||input.items.length>6||!Array.isArray(input.shipments)||input.shipments.length>6||!Array.isArray(input.returns)||input.returns.length>8)fail('Invalid fulfillment snapshot');
 const items=new Map(),allocated=new Map(),shipments=new Map(),returns=new Map(),claimed=new Map();
 for(const l of input.items){
  if(!exact(l,['id','label','ordered','cancelled','unitPrice'])||!id(l.id)||items.has(l.id)||!text(l.label,100)||!int(l.ordered,1,99)||!int(l.cancelled,0,l.ordered)||!int(l.unitPrice,0,100000000))fail('Invalid order item');
  items.set(l.id,{...l});allocated.set(l.id,0);
 }
 for(const s of input.shipments){
  if(!exact(s,['id','label','state','lines','note'])||!id(s.id)||shipments.has(s.id)||!text(s.label,80)||typeof s.state!=='string'||!Object.hasOwn(shipmentLabels,s.state)||!text(s.note,160)||!Array.isArray(s.lines)||s.lines.length<1||s.lines.length>6)fail('Invalid shipment');
  const seen=new Set(),lines=[];
  for(const l of s.lines){
   if(!exact(l,['itemId','quantity'])||!items.has(l.itemId)||seen.has(l.itemId)||!int(l.quantity,1,99))fail('Invalid shipment line');
   const item=items.get(l.itemId),next=allocated.get(l.itemId)+l.quantity;
   if(next>item.ordered-item.cancelled)fail('Shipment exceeds uncancelled quantity');
   seen.add(l.itemId);allocated.set(l.itemId,next);lines.push({...l});
  }
  shipments.set(s.id,{...s,lines});
 }
 for(const r of input.returns){
  if(!exact(r,['id','shipmentId','itemId','quantity','state','refund','note'])||!id(r.id)||returns.has(r.id)||!shipments.has(r.shipmentId)||!items.has(r.itemId)||!int(r.quantity,1,99)||typeof r.state!=='string'||!Object.hasOwn(returnLabels,r.state)||!text(r.note,160))fail('Invalid return');
  const s=shipments.get(r.shipmentId),l=s.lines.find(x=>x.itemId===r.itemId);
  if(s.state!=='delivered'||!l||r.quantity>l.quantity)fail('Return requires delivered shipment quantity');
  if(r.state==='refunded'?!int(r.refund,0,items.get(r.itemId).unitPrice*r.quantity):r.refund!==null)fail('Invalid refund evidence');
  const key=r.shipmentId+'>'+r.itemId;
  const count=(claimed.get(key)??0)+(r.state==='rejected'?0:r.quantity);
  if(count>l.quantity)fail('Return quantity exceeds delivered shipment line');
  claimed.set(key,count);returns.set(r.id,{...r});
 }
 return {title:input.title,orderId:input.orderId,items:[...items.values()],shipments:[...shipments.values()],returns:[...returns.values()]};
}
export function planFulfillment(input){
 const d=normalizeFulfillment(input);
 const items=d.items.map(item=>{
  const quantities={packed:0,shipped:0,delivered:0,lost:0};
  for(const s of d.shipments)for(const l of s.lines)if(l.itemId===item.id)quantities[s.state]+=l.quantity;
  const unallocated=item.ordered-item.cancelled-Object.values(quantities).reduce((a,b)=>a+b,0);
  const records=d.returns.filter(r=>r.itemId===item.id);
  return {...item,...quantities,unallocated,returnPending:records.filter(r=>['requested','received'].includes(r.state)).reduce((a,r)=>a+r.quantity,0),returned:records.filter(r=>r.state==='refunded').reduce((a,r)=>a+r.quantity,0),refund:records.filter(r=>r.state==='refunded').reduce((a,r)=>a+r.refund,0)};
 });
 const totals=Object.fromEntries(['ordered','cancelled','packed','shipped','delivered','lost','unallocated','returnPending','returned','refund'].map(k=>[k,items.reduce((a,l)=>a+l[k],0)]));
 return {...d,items,totals,shipments:d.shipments.map(s=>({...s,stateLabel:shipmentLabels[s.state]})),returns:d.returns.map(r=>({...r,stateLabel:returnLabels[r.state]}))};
}
export const orderMoney=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+'원';
export function fulfillmentPageRequest(input,{mode='light'}={}){
 const p=planFulfillment(input),t=p.totals;if(!['light','dark'].includes(mode))fail('Invalid mode');
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:p.title,description:p.orderId+' · 합성 배송·반품 기록 검토 · 실제 주문 변경 없음',kpis:[{label:'주문 수량',value:String(t.ordered),unit:'개'},{label:'배송 완료',value:String(t.delivered),unit:'개'},{label:'미배정·분실',value:String(t.unallocated+t.lost),unit:'개'},{label:'기록 환불액',value:orderMoney(t.refund)}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'fulfillment-items',content:{title:'품목별 수량',items:p.items.map(l=>({key:l.label,value:'주문 '+l.ordered+' · 취소 '+l.cancelled+' · 배송 완료 '+l.delivered+' · 배송 중 '+l.shipped+' · 미배정 '+l.unallocated+' · 분실 '+l.lost}))}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'fulfillment-records',content:{title:'배송·반품 기록',items:[...p.shipments.map(s=>({key:s.label,value:s.stateLabel+' · '+s.note})),...p.returns.map(r=>({key:r.id,value:r.stateLabel+' · '+r.quantity+'개 · '+(r.refund===null?'환불 기록 없음':orderMoney(r.refund))}))].slice(0,14).concat(p.shipments.length||p.returns.length?[]:[{key:'기록',value:'배송 및 반품 기록 없음'}])}}
 ]};
}
