export function attachCommerce(doc,input,api){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];
 if(panels.length!==2||panels.some(p=>p.dataset.commerceAttached))return false;
 const [a,b]=panels.map(p=>p.querySelector('.pf-inspector'));if(!a||!b)return false;
 let data=api.normalizeCommerce(input),color=data.colors[0].id,size=data.sizes[0].id;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const opts=make('section',undefined,'commerce-options');opts.setAttribute('aria-label','상품 옵션');
 const colors=make('fieldset'),sizes=make('fieldset');colors.append(make('legend','색상'));sizes.append(make('legend','사이즈'));
 const swatches=make('div',undefined,'commerce-choices'),choices=make('div',undefined,'commerce-choices');
 const price=make('p',undefined,'commerce-price'),availability=make('p');availability.setAttribute('role','status');
 const add=make('button','장바구니에 담기');add.type='button';
 const status=make('p');status.setAttribute('role','status');status.dataset.commerceMessage='true';
 const cart=make('section',undefined,'commerce-cart');cart.setAttribute('aria-label','로컬 장바구니');
 const lines=make('ul',undefined,'commerce-lines');lines.setAttribute('aria-label','장바구니 상품');
 const totals=make('dl',undefined,'commerce-totals'),shippingNote=make('p',undefined,'commerce-shipping');const reset=make('button','장바구니 초기화');reset.type='button';
 const output=make('textarea');output.readOnly=true;output.rows=4;output.setAttribute('aria-label','장바구니 초안 JSON');
 const details=make('details');details.append(make('summary','재생 가능한 초안 JSON'),output);
 const active=()=>data.variants.find(v=>v.colorId===color&&v.sizeId===size);
 const quantity=id=>data.cart.find(l=>l.variantId===id)?.quantity??0;
 const name=v=>data.colors.find(c=>c.id===v.colorId).label+' / '+data.sizes.find(s=>s.id===v.sizeId).label;
 function change(id,n,action){try{data=api.editCommerceCart(data,{variantId:id,quantity:n});render();if(action){const line=[...lines.children].find(e=>e.dataset.cartVariant===id),same=line?.querySelector('[data-cart-action="'+action+'"]');if(same&&!same.disabled)same.focus();else (line?.querySelector('button:not(:disabled)')??lines.querySelector('button:not(:disabled)')??(add.disabled?reset:add)).focus();}status.textContent='로컬 장바구니 반영 · 실제 주문 없음';}catch(e){status.textContent=e.message;}}
 for(const c of data.colors){const button=make('button');button.type='button';button.dataset.color=c.id;const sw=make('span',undefined,'commerce-swatch');sw.style.backgroundColor=c.hex;sw.setAttribute('aria-hidden','true');button.append(sw,make('span',c.label));button.addEventListener('click',()=>{color=c.id;renderOptions();});swatches.append(button);}
 for(const s of data.sizes){const button=make('button',s.label);button.type='button';button.dataset.size=s.id;button.addEventListener('click',()=>{size=s.id;renderOptions();});choices.append(button);}
 function renderOptions(){
  for(const button of swatches.children)button.setAttribute('aria-pressed',String(button.dataset.color===color));
  for(const button of choices.children){const v=data.variants.find(v=>v.colorId===color&&v.sizeId===button.dataset.size);button.setAttribute('aria-pressed',String(button.dataset.size===size));button.dataset.optionState=!v?'unregistered':v.stock?'available':'sold-out';button.textContent=data.sizes.find(s=>s.id===button.dataset.size).label+(v?(v.stock?'':' · 품절'):' · 미등록');}
  const v=active();price.replaceChildren();if(v){price.append(make('strong',api.commerceMoney(v.price)));if(v.originalPrice>v.price)price.append(make('s',api.commerceMoney(v.originalPrice)));}
  else price.textContent='판매 옵션 없음';
  availability.dataset.optionState=!v?'unregistered':!v.stock?'sold-out':quantity(v.id)>=Math.min(v.stock,99)?'limit':'available';availability.textContent=!v?'등록되지 않은 옵션 조합':!v.stock?'품절':quantity(v.id)>=Math.min(v.stock,99)?'담을 수 있는 수량 한도 도달':'재고 '+v.stock+'개 · 장바구니 '+quantity(v.id)+'개';
  add.disabled=!v||quantity(v.id)>=Math.min(v.stock,99);
 }
 function render(){
  renderOptions();const t=api.commerceTotals(data);lines.replaceChildren();
  for(const l of t.lines){const v=data.variants.find(v=>v.id===l.variantId),li=make('li');li.dataset.cartVariant=l.variantId;
   const heading=make('strong',name(v)),amount=make('span',api.commerceMoney(l.amount));
   const controls=make('div',undefined,'commerce-quantity');const dec=make('button','−'),inc=make('button','+'),remove=make('button','삭제');for(const button of [dec,inc,remove])button.type='button';
   dec.setAttribute('aria-label',name(v)+' 수량 감소');inc.setAttribute('aria-label',name(v)+' 수량 증가');remove.setAttribute('aria-label',name(v)+' 삭제');dec.disabled=l.quantity===1;inc.disabled=l.quantity>=Math.min(v.stock,99);
   dec.dataset.cartAction='decrease';inc.dataset.cartAction='increase';remove.dataset.cartAction='remove';dec.addEventListener('click',()=>change(v.id,l.quantity-1,'decrease'));inc.addEventListener('click',()=>change(v.id,l.quantity+1,'increase'));remove.addEventListener('click',()=>change(v.id,0,'remove'));
   controls.append(dec,make('span',String(l.quantity)),inc,remove);li.append(heading,amount,controls);lines.append(li);
  }
  if(!t.lines.length)lines.append(make('li','담긴 상품 없음'));
  totals.replaceChildren(...[['상품 금액',t.subtotal],['정가 대비 할인',t.discount],['배송비',t.shipping],['합계',t.total]].flatMap(([k,v])=>[make('dt',k),make('dd',api.commerceMoney(v))]));
  shippingNote.textContent=data.shipping.freeAt===null?'고정 배송비 '+api.commerceMoney(data.shipping.fee):t.lines.length&&t.subtotal>=data.shipping.freeAt?'무료 배송 조건 충족':'무료 배송까지 '+api.commerceMoney(Math.max(0,data.shipping.freeAt-t.subtotal))+' 남음';
  output.value=JSON.stringify({version:1,kind:'commerce',mode:api.mode,input:data},null,2);
 }
 colors.append(swatches);sizes.append(choices);add.addEventListener('click',()=>{const v=active();if(v)change(v.id,quantity(v.id)+1);});
 reset.addEventListener('click',()=>{data=api.normalizeCommerce(input);render();status.textContent='원본 장바구니로 초기화';});
 opts.append(make('p','합성 상품 · 선택한 옵션의 가격과 재고만 표시합니다.'),colors,sizes,price,availability,add,status);
 cart.append(make('p','실제 결제 없음 · 원본 KPI는 초기 기록이며 아래 합계는 현재 로컬 초안입니다.'),lines,totals,shippingNote,make('p','배송 규칙: '+(data.shipping.freeAt===null?'고정 배송비':api.commerceMoney(data.shipping.freeAt)+' 이상 무료')+' · '+api.commerceMoney(data.shipping.fee)),reset,details);
 a.replaceWith(opts);b.replaceWith(cart);panels.forEach(p=>p.dataset.commerceAttached='true');render();return true;
}
export const COMMERCE_CSS='.commerce-options,.commerce-cart{display:grid;gap:var(--kit-sp-item);min-width:0;overflow-wrap:anywhere}.commerce-options fieldset{min-width:0;border:0;padding:0;margin:0}.commerce-options legend{font-weight:650;margin-bottom:var(--kit-sp-near)}.commerce-choices{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight)}.commerce-options button,.commerce-cart button{min-height:44px;min-width:44px;padding:var(--kit-sp-near);border:1px solid var(--kit-border);border-radius:var(--kit-radius);color:var(--kit-text);background:var(--kit-surface);font:inherit;cursor:pointer;max-width:100%}.commerce-options button[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.commerce-options button:disabled,.commerce-cart button:disabled{opacity:.6;cursor:not-allowed}.commerce-swatch{display:inline-block;width:20px;height:20px;border:1px solid var(--kit-border);border-radius:50%;vertical-align:middle;margin-inline-end:6px}.commerce-price{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--kit-sp-near);font-variant-numeric:tabular-nums}.commerce-price strong{font-size:max(22px,var(--kit-t-sub))}.commerce-price s{color:var(--kit-muted)}.commerce-lines{list-style:none;margin:0;padding:0;display:grid;gap:var(--kit-sp-item)}.commerce-lines li{display:grid;gap:var(--kit-sp-tight);border-block-end:1px solid var(--kit-border);padding-block-end:var(--kit-sp-near)}.commerce-quantity{display:flex;flex-wrap:wrap;gap:var(--kit-sp-tight);align-items:center}.commerce-totals{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--kit-sp-near);margin:0;font-variant-numeric:tabular-nums}.commerce-totals dd{margin:0;text-align:end}.commerce-totals dt:last-of-type,.commerce-totals dd:last-of-type{font-weight:700;border-block-start:1px solid var(--kit-border);padding-block-start:var(--kit-sp-near)}.commerce-cart textarea{box-sizing:border-box;width:100%;min-width:0;background:var(--kit-sunken);color:var(--kit-text);border:1px solid var(--kit-border)}.commerce-options :focus-visible,.commerce-cart :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.commerce-options [data-option-state=sold-out],.commerce-options [data-option-state=unregistered]{border-style:dashed}.commerce-options p[data-option-state]{margin:0;padding:var(--kit-sp-near);background:var(--kit-soft);border-inline-start:3px solid var(--kit-border)}.commerce-options p[data-option-state=available]{border-inline-start-color:var(--kit-success)}.commerce-options p[data-option-state=sold-out],.commerce-options p[data-option-state=limit]{border-inline-start-color:var(--kit-warning)}.commerce-shipping{margin:0;padding:var(--kit-sp-near);background:var(--kit-soft);border-radius:var(--kit-radius)}.commerce-totals dd:last-of-type{font-size:max(20px,var(--kit-t-sub))}.commerce-quantity>span{min-width:2ch;text-align:center;font-variant-numeric:tabular-nums}';
