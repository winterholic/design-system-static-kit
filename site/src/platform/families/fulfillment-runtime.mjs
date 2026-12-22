export function attachFulfillment(doc,p,api){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];if(panels.length!==2||panels.some(x=>x.dataset.fulfillmentAttached))return false;
 const [a,b]=panels.map(x=>x.querySelector('.pf-inspector'));if(!a||!b)return false;
 const make=(tag,text,cls)=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
 const left=make('section',undefined,'fulfillment-view');left.setAttribute('aria-label','품목 진행 현황');
 const right=make('section',undefined,'fulfillment-view');right.setAttribute('aria-label','배송 및 반품 상세');
 const items=new Map(p.items.map(x=>[x.id,x])),shipments=new Map(p.shipments.map(x=>[x.id,x]));
 const itemList=make('ul',undefined,'fulfillment-items');itemList.setAttribute('aria-label','주문 품목');
 const records=make('ul',undefined,'fulfillment-records');records.setAttribute('aria-label','기록 목록');
 const details=make('dl',undefined,'fulfillment-facts'),heading=make('h4','선택 기록 없음'),notice=make('p');notice.setAttribute('role','status');
 const filter=make('select'),filterLabel=make('label','기록 유형'),count=make('p',undefined,'fulfillment-note'),clear=make('button','품목 필터 해제');count.setAttribute('role','status');clear.type='button';clear.addEventListener('click',()=>{selectedItem=null;selectedRecord=null;renderRecords();filter.focus();});
 for(const [v,l] of [['all','전체'],['shipment','배송'],['return','반품']]){const o=make('option',l);o.value=v;filter.append(o);}
 filterLabel.append(filter);
 let selectedItem=null,selectedRecord=null;
 const itemButtons=new Map(),recordButtons=new Map();
 const fields=[['unallocated','미배정'],['packed','포장'],['shipped','배송 중'],['delivered','배송 완료'],['lost','분실'],['cancelled','취소']];
 for(const l of p.items){
  const li=make('li'),button=make('button',l.label);button.type='button';button.dataset.orderItem=l.id;button.setAttribute('aria-pressed','false');
  button.addEventListener('click',()=>{selectedItem=selectedItem===l.id?null:l.id;selectedRecord=null;renderRecords();});
  itemButtons.set(l.id,button);li.append(button,make('p','주문 '+l.ordered+'개 · 배송 완료 '+l.delivered+'개'));
  const bar=make('div',undefined,'fulfillment-bar');bar.setAttribute('aria-hidden','true');
  const legend=make('ul',undefined,'fulfillment-legend');
  for(const [key,label] of fields){if(!l[key])continue;const segment=make('span');segment.dataset.state=key;segment.style.flexGrow=String(l[key]);bar.append(segment);const entry=make('li',label+' '+l[key]+'개');entry.dataset.legendState=key;legend.append(entry);}
  li.append(bar,legend,make('p','반품 진행 '+l.returnPending+'개 · 환불 기록 '+l.returned+'개 · '+api.orderMoney(l.refund),'fulfillment-note'));
  itemList.append(li);
 }
 const all=[...p.shipments.map(s=>({kind:'shipment',id:s.id,label:s.label,state:s.stateLabel,record:s,items:s.lines.map(x=>x.itemId)})),...p.returns.map(r=>({kind:'return',id:r.id,label:r.id,state:r.stateLabel,record:r,items:[r.itemId]}))];
 function show(record){
  selectedRecord=record?record.kind+':'+record.id:null;
  heading.textContent=record?record.label:'선택 기록 없음';notice.textContent=record?record.state:'';
  let facts=[];
  if(record){const x=record.record;facts=record.kind==='shipment'?[['상태',x.stateLabel],['품목',x.lines.map(l=>items.get(l.itemId).label+' '+l.quantity+'개').join(' / ')],['기록',x.note]]:[['상태',x.stateLabel],['원 배송',shipments.get(x.shipmentId).label],['품목',items.get(x.itemId).label],['수량',x.quantity+'개'],['환불액',x.refund===null?'환불 기록 없음':api.orderMoney(x.refund)],['기록',x.note]];}
  details.replaceChildren(...facts.flatMap(([k,v])=>[make('dt',k),make('dd',v)]));
  for(const [key,button] of recordButtons)button.setAttribute('aria-pressed',String(key===selectedRecord));
 }
 function renderRecords(){
  for(const [id,button] of itemButtons)button.setAttribute('aria-pressed',String(id===selectedItem));
  records.replaceChildren();recordButtons.clear();
  const visible=all.filter(r=>(filter.value==='all'||r.kind===filter.value)&&(!selectedItem||r.items.includes(selectedItem)));count.textContent='기록 '+visible.length+' / '+all.length+'건'+(selectedItem?' · '+items.get(selectedItem).label:'');clear.hidden=!selectedItem;
  for(const r of visible){const li=make('li'),button=make('button');button.type='button';button.dataset.recordKind=r.kind;button.dataset.recordId=r.id;button.append(make('strong',r.label),make('span',r.state,'fulfillment-note'));button.addEventListener('click',()=>show(r));recordButtons.set(r.kind+':'+r.id,button);li.append(button);records.append(li);}
  if(!visible.length)records.append(make('li','해당 배송·반품 기록 없음'));
  show(visible.find(r=>r.kind+':'+r.id===selectedRecord)??null);
 }
 filter.addEventListener('change',()=>{selectedRecord=null;renderRecords();});
 left.append(make('p','취소·미배정·운송·인도를 구분합니다. 반품은 배송 완료 수량의 별도 후속 기록입니다.','fulfillment-note'),itemList);
 right.append(filterLabel,count,clear,records,heading,notice,details,make('p','기록된 환불액만 합산합니다. 실제 배송 조회 및 환불 실행 없음.','fulfillment-note'));
 a.replaceWith(left);b.replaceWith(right);panels.forEach(x=>x.dataset.fulfillmentAttached='true');renderRecords();return true;
}
export const FULFILLMENT_CSS='.fulfillment-view{display:grid;gap:var(--kit-sp-item);min-width:0;overflow-wrap:anywhere}.fulfillment-items,.fulfillment-records{list-style:none;margin:0;padding:0;display:grid;gap:var(--kit-sp-near)}.fulfillment-items>li{display:grid;gap:var(--kit-sp-tight);padding-block-end:var(--kit-sp-near);border-block-end:1px solid var(--kit-border)}.fulfillment-view button,.fulfillment-view select{min-height:44px;min-width:0;max-width:100%;padding:var(--kit-sp-near);border:1px solid var(--kit-border);border-radius:var(--kit-radius);background:var(--kit-surface);color:var(--kit-text);font:inherit;text-align:start;overflow-wrap:anywhere}.fulfillment-view button{cursor:pointer}.fulfillment-view button[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.fulfillment-records button{width:100%;display:grid;gap:var(--kit-sp-tight)}.fulfillment-bar{display:flex;height:12px;overflow:hidden;border-radius:3px;gap:1px}.fulfillment-bar span{flex-basis:0;background:var(--kit-muted)}.fulfillment-bar [data-state=delivered]{background:var(--kit-success)}.fulfillment-bar [data-state=shipped]{background:var(--kit-action)}.fulfillment-bar [data-state=lost]{background:var(--kit-danger)}.fulfillment-bar [data-state=cancelled]{background:var(--kit-border)}.fulfillment-bar [data-state=packed]{background:var(--kit-warning)}.fulfillment-legend{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight) var(--kit-sp-near);list-style:none;padding:0;margin:0;font-size:max(14px,var(--kit-t-small));font-variant-numeric:tabular-nums}.fulfillment-note{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}.fulfillment-facts{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:var(--kit-sp-near);margin:0}.fulfillment-facts dd{margin:0;overflow-wrap:anywhere}.fulfillment-view label{display:grid;gap:var(--kit-sp-tight)}.fulfillment-view h4{font-size:max(16px,var(--kit-t-sub));margin:0}.fulfillment-view :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}@media(max-width:640px){.fulfillment-facts{grid-template-columns:1fr}}.fulfillment-view [hidden]{display:none!important}.fulfillment-legend [data-legend-state]{display:inline-flex;align-items:center;gap:.35em}.fulfillment-legend [data-legend-state]::before{content:"";display:inline-block;width:.7em;height:.7em;background:var(--kit-muted);border:1px solid var(--kit-border);border-radius:2px}.fulfillment-legend [data-legend-state=delivered]::before{background:var(--kit-success)}.fulfillment-legend [data-legend-state=shipped]::before{background:var(--kit-action)}.fulfillment-legend [data-legend-state=lost]::before{background:var(--kit-danger)}.fulfillment-legend [data-legend-state=cancelled]::before{background:var(--kit-border)}.fulfillment-legend [data-legend-state=packed]::before{background:var(--kit-warning)}.fulfillment-facts{padding:var(--kit-sp-near);background:var(--kit-soft);border-radius:var(--kit-radius)}.fulfillment-facts dt{color:var(--kit-muted)}';
