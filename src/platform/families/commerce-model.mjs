// Integer KRW only; no network, tax estimation or real checkout.
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const fail=m=>{throw new TypeError(m)};
export function normalizeCommerce(input){
 if(!exact(input,['title','product','colors','sizes','variants','shipping','cart'])||!text(input.title,100)||!text(input.product,120)||!Array.isArray(input.colors)||input.colors.length<1||input.colors.length>6||!Array.isArray(input.sizes)||input.sizes.length<1||input.sizes.length>6||!Array.isArray(input.variants)||input.variants.length>24||!Array.isArray(input.cart)||input.cart.length>12)fail('Invalid commerce snapshot');
 const colors=new Map(),sizes=new Map(),variants=new Map(),pairs=new Set();
 for(const c of input.colors){if(!exact(c,['id','label','hex'])||!id(c.id)||colors.has(c.id)||!text(c.label,60)||typeof c.hex!=='string'||!/^#[0-9a-fA-F]{6}$/.test(c.hex))fail('Invalid color');colors.set(c.id,{...c});}
 for(const s of input.sizes){if(!exact(s,['id','label'])||!id(s.id)||sizes.has(s.id)||!text(s.label,60))fail('Invalid size');sizes.set(s.id,{...s});}
 for(const v of input.variants){
  if(!exact(v,['id','colorId','sizeId','price','originalPrice','stock'])||!id(v.id)||variants.has(v.id)||!colors.has(v.colorId)||!sizes.has(v.sizeId)||pairs.has(v.colorId+'>'+v.sizeId)||!int(v.price,0,100000000)||!int(v.originalPrice,v.price,100000000)||!int(v.stock,0,999))fail('Invalid variant');
  pairs.add(v.colorId+'>'+v.sizeId);variants.set(v.id,{...v});
 }
 const shipping=input.shipping;if(!exact(shipping,['fee','freeAt'])||!int(shipping.fee,0,1000000)||!(shipping.freeAt===null||int(shipping.freeAt,1,1000000000)))fail('Invalid shipping rule');
 const cart=new Map();for(const l of input.cart){if(!exact(l,['variantId','quantity'])||!variants.has(l.variantId)||cart.has(l.variantId)||!int(l.quantity,1,Math.min(99,variants.get(l.variantId).stock)))fail('Invalid cart line');cart.set(l.variantId,{...l});}
 return {title:input.title,product:input.product,colors:[...colors.values()],sizes:[...sizes.values()],variants:[...variants.values()],shipping:{...shipping},cart:[...cart.values()]};
}
export function commerceTotals(input){
 const d=normalizeCommerce(input),byId=new Map(d.variants.map(v=>[v.id,v]));
 const lines=d.cart.map(l=>{const v=byId.get(l.variantId);return {...l,price:v.price,originalPrice:v.originalPrice,amount:v.price*l.quantity,discount:(v.originalPrice-v.price)*l.quantity};});
 const subtotal=lines.reduce((a,l)=>a+l.amount,0),discount=lines.reduce((a,l)=>a+l.discount,0);
 const shipping=lines.length&&(d.shipping.freeAt===null||subtotal<d.shipping.freeAt)?d.shipping.fee:0;
 return {lines,quantity:lines.reduce((a,l)=>a+l.quantity,0),subtotal,discount,shipping,total:subtotal+shipping};
}
// Set an absolute quantity atomically; zero removes, missing/stock/excess rejected.
export function editCommerceCart(input,op){
 const d=normalizeCommerce(input);if(!exact(op,['variantId','quantity'])||!id(op.variantId))fail('Invalid cart operation');
 const v=d.variants.find(v=>v.id===op.variantId);if(!v||!int(op.quantity,0,Math.min(v.stock,99)))fail('재고 또는 수량 한도를 초과했습니다.');
 const next=d.cart.filter(l=>l.variantId!==v.id);if(op.quantity)next.push({variantId:v.id,quantity:op.quantity});
 // Stable variant order independent of order of edits.
 const order=new Map(d.variants.map((v,i)=>[v.id,i]));next.sort((a,b)=>order.get(a.variantId)-order.get(b.variantId));
 return normalizeCommerce({...d,cart:next});
}
export function commerceMoney(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+'원';}
export function commercePageRequest(input,{mode='light'}={}){
 const d=normalizeCommerce(input),t=commerceTotals(d);if(!['light','dark'].includes(mode))fail('Invalid mode');
 const name=v=>d.colors.find(c=>c.id===v.colorId).label+' / '+d.sizes.find(s=>s.id===v.sizeId).label;
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:d.product+' · 합성 상품과 로컬 장바구니 · 실제 결제 없음',kpis:[{label:'상품 금액',value:commerceMoney(t.subtotal)},{label:'정가 대비 할인',value:commerceMoney(t.discount)},{label:'배송비',value:commerceMoney(t.shipping)},{label:'합계',value:commerceMoney(t.total)}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'commerce-options',content:{title:d.product,items:d.variants.length?d.variants.map(v=>({key:name(v),value:commerceMoney(v.price)+' · '+(v.stock?'재고 '+v.stock:'품절')})):[{key:'옵션',value:'등록된 옵션 없음'}]}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'commerce-cart',content:{title:'장바구니 원본 기록',items:t.lines.length?t.lines.map(l=>({key:name(d.variants.find(v=>v.id===l.variantId)),value:l.quantity+'개 · '+commerceMoney(l.amount)})):[{key:'장바구니',value:'담긴 상품 없음'}]}}
 ]};
}
