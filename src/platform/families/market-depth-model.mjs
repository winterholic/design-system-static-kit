// Synthetic, integer KRW market snapshots; no market connection, execution or recommendation.
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const fail=m=>{throw new TypeError(m)};
const validTime=x=>typeof x==='string'&&/^\d\d:\d\d:\d\d$/.test(x)&&+x.slice(0,2)<24&&+x.slice(3,5)<60&&+x.slice(6)<60;
export const marketMoney=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+'원';
export function normalizeMarketDepth(input){
 if(!exact(input,['title','symbol','state','asOf','tickSize','bids','asks','trades'])||!text(input.title,100)||!text(input.symbol,30)||!['recorded','delayed','unavailable'].includes(input.state)||!int(input.tickSize,1,1000000)||!Array.isArray(input.bids)||input.bids.length>8||!Array.isArray(input.asks)||input.asks.length>8||!Array.isArray(input.trades)||input.trades.length>12)fail('Invalid market snapshot');
 if(input.state==='unavailable'?(input.asOf!==null||input.bids.length||input.asks.length||input.trades.length):!validTime(input.asOf))fail('Invalid market time or unavailable data');
 const price=x=>int(x,1,100000000)&&x%input.tickSize===0;
 const side=(rows,descending)=>{
  let previous=null;return rows.map(r=>{
   if(!exact(r,['price','quantity'])||!price(r.price)||!int(r.quantity,1,1000000)||(previous!==null&&(descending?r.price>=previous:r.price<=previous)))fail('Invalid or unsorted price level');
   previous=r.price;return {...r};
  });
 };
 const bids=side(input.bids,true),asks=side(input.asks,false);
 // A continuous trading snapshot only: auction/crossed books are not silently normalized.
 if(bids.length&&asks.length&&bids[0].price>=asks[0].price)fail('Crossed or locked book unsupported');
 const seen=new Set();let previous=input.asOf;
 const trades=input.trades.map(t=>{
  if(!exact(t,['id','time','price','quantity','side'])||!id(t.id)||seen.has(t.id)||!validTime(t.time)||t.time>previous||!price(t.price)||!int(t.quantity,1,1000000)||!['buy','sell','unknown'].includes(t.side))fail('Invalid recorded trade');
  previous=t.time;seen.add(t.id);return {...t};
 });
 return {title:input.title,symbol:input.symbol,state:input.state,asOf:input.asOf,tickSize:input.tickSize,bids,asks,trades};
}
export function planMarketDepth(input){
 const d=normalizeMarketDepth(input);
 const side=rows=>{let total=0;return rows.map(r=>({...r,cumulative:total+=r.quantity}));};
 const bids=side(d.bids),asks=side(d.asks),bestBid=bids[0]?.price??null,bestAsk=asks[0]?.price??null;
 return {...d,bids,asks,bestBid,bestAsk,spread:bestBid===null||bestAsk===null?null:bestAsk-bestBid,lastTrade:d.trades[0]?.price??null,maxDepth:Math.max(1,...bids.map(x=>x.cumulative),...asks.map(x=>x.cumulative))};
}
// Limit-price arithmetic only. No fill estimate, transmission, balance or fee inference.
export function estimateLimitOrder(input,order){
 const d=normalizeMarketDepth(input);
 if(d.state==='unavailable')fail('호가 기록이 없어 주문 견본을 계산할 수 없습니다.');
 if(!exact(order,['side','price','quantity'])||!['buy','sell'].includes(order.side)||!int(order.price,1,100000000)||order.price%d.tickSize!==0||!int(order.quantity,1,100000))fail('가격 단위 또는 수량을 확인하세요.');
 return {...order,notional:order.price*order.quantity,currency:'KRW',recordState:d.state};
}
export function marketDepthPageRequest(input,{mode='light'}={}){
 const d=planMarketDepth(input);if(!['light','dark'].includes(mode))fail('Invalid mode');
 const amount=x=>x===null?'기록 없음':marketMoney(x);
 const rows=[...d.asks.slice().reverse().map(r=>({key:'매도 '+marketMoney(r.price),value:r.quantity+'주'})),...d.bids.map(r=>({key:'매수 '+marketMoney(r.price),value:r.quantity+'주'}))];
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:d.symbol+' · 합성 시장 데이터 · '+({recorded:'기록 시점',delayed:'지연 기록',unavailable:'데이터 없음'}[d.state])+' · 실제 거래 없음',kpis:[{label:'최우선 매수',value:amount(d.bestBid)},{label:'최우선 매도',value:amount(d.bestAsk)},{label:'호가 차이',value:amount(d.spread)},{label:'최근 체결 기록',value:amount(d.lastTrade)}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'market-book',content:{title:'호가 잔량',items:rows.length?rows:[{key:'호가',value:'기록 없음'}]}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'market-trades',content:{title:'체결 기록 및 주문 견본',items:d.trades.length?d.trades.map(t=>({key:t.time,value:marketMoney(t.price)+' · '+t.quantity+'주 · '+({buy:'매수',sell:'매도',unknown:'방향 미수집'}[t.side])})):[{key:'체결',value:'기록 없음'}]}}
 ]};
}
