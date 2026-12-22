export function attachMarketDepth(doc,d,input,api){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];if(panels.length!==2||panels.some(p=>p.dataset.marketAttached))return false;
 const [a,b]=panels.map(p=>p.querySelector('.pf-inspector'));if(!a||!b)return false;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const left=make('section',undefined,'market-view');left.setAttribute('aria-label','호가창');
 const right=make('section',undefined,'market-view');right.setAttribute('aria-label','체결 및 주문 견본');
 const status=make('p',d.state==='unavailable'?'시장 데이터 없음':(d.state==='delayed'?'지연 기록':'기록 시점')+' · '+d.asOf,'market-note');status.dataset.marketState=d.state;left.append(status);
 const table=make('table',undefined,'market-book'),caption=make('caption','매도·매수 잔량 (합성 데이터)'),head=make('thead'),hr=make('tr');
 for(const label of ['방향','가격','잔량','누적 잔량']){const th=make('th',label);th.scope='col';hr.append(th);}head.append(hr);table.append(caption,head);
 const body=make('tbody'),price=make('input'),quantity=make('input'),side=make('select');
 for(const [value,label] of [['buy','매수'],['sell','매도']]){const option=make('option',label);option.value=value;side.append(option);}
 const format=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
 const form=make('section',undefined,'market-order');form.setAttribute('aria-label','지정가 금액 계산 견본');
 const label=(s,e)=>{const l=make('label',s);l.append(e);return l;};
 price.type='number';price.min=String(d.tickSize);price.max='100000000';price.step=String(d.tickSize);
 quantity.type='number';quantity.min='1';quantity.max='100000';quantity.step='1';quantity.value='1';
 if(d.bestAsk!==null||d.bestBid!==null)price.value=String(d.bestAsk??d.bestBid);
 const output=make('p','금액 미계산','market-estimate');output.setAttribute('role','status');output.dataset.marketEstimate='true';
 function estimate(){try{if(!price.value||!quantity.value)throw new TypeError('가격과 수량을 입력하세요.');const result=api.estimateLimitOrder(input,{side:side.value,price:Number(price.value),quantity:Number(quantity.value)});output.dataset.estimateState='ready';output.textContent='지정가 금액 '+api.marketMoney(result.notional)+' · 수수료 제외';}catch(e){output.dataset.estimateState='invalid';output.textContent=e.message;}}
 function row(r,kind){
  const tr=make('tr');tr.dataset.bookSide=kind;tr.dataset.bookPrice=String(r.price);if(r.price===(kind==='ask'?d.bestAsk:d.bestBid))tr.dataset.bestLevel='true';
  const direction=make('th',kind==='ask'?'매도':'매수');direction.scope='row';
  const cell=make('td'),pick=make('button',api.marketMoney(r.price));pick.type='button';pick.setAttribute('aria-label',(kind==='ask'?'매도':'매수')+' 호가 '+api.marketMoney(r.price)+' 선택');
  pick.addEventListener('click',()=>{price.value=String(r.price);side.value=kind==='ask'?'buy':'sell';estimate();price.focus();});cell.append(pick);
  const depth=make('td',format(r.cumulative));depth.className='market-depth';const bar=make('span');bar.className='market-depth-bar';bar.style.width=r.cumulative/d.maxDepth*100+'%';bar.setAttribute('aria-hidden','true');depth.prepend(bar);
  tr.append(direction,cell,make('td',format(r.quantity)),depth);return tr;
 }
 for(const r of d.asks.slice().reverse())body.append(row(r,'ask'));
 const mid=make('tr'),spread=make('td',d.spread===null?'호가 차이 기록 없음':'호가 차이 '+api.marketMoney(d.spread));spread.colSpan=4;spread.className='market-spread';mid.append(spread);body.append(mid);
 for(const r of d.bids)body.append(row(r,'bid'));table.append(body);
 if(d.asks.length||d.bids.length){const scroll=make('div',undefined,'market-scroll');scroll.setAttribute('role','region');scroll.setAttribute('aria-label','호가 표');scroll.setAttribute('data-layout-scroll','');scroll.tabIndex=0;scroll.append(table);left.append(scroll);}
 else left.append(make('p','호가 기록 없음'));
 const trades=make('table',undefined,'market-trades'),tradeHead=make('thead'),trh=make('tr');
 for(const l of ['시각','가격','수량','방향']){const th=make('th',l);th.scope='col';trh.append(th);}tradeHead.append(trh);
 const tradeBody=make('tbody');for(const t of d.trades){const tr=make('tr');tr.dataset.tradeId=t.id;tr.append(make('td',t.time),make('td',api.marketMoney(t.price)),make('td',format(t.quantity)),make('td',({buy:'매수',sell:'매도',unknown:'미수집'}[t.side])));tradeBody.append(tr);}
 trades.append(make('caption','제공된 체결 기록'),tradeHead,tradeBody);
 if(d.trades.length){const sc=make('div',undefined,'market-scroll');sc.setAttribute('role','region');sc.setAttribute('aria-label','체결 표');sc.setAttribute('data-layout-scroll','');sc.tabIndex=0;sc.append(trades);right.append(sc);}else right.append(make('p','체결 기록 없음'));
 form.append(make('h4','지정가 금액 견본'),make('p','실제 주문·체결·수수료 계산 없음. 매수·매도 선택은 로컬 계산에만 사용합니다.','market-note'),label('주문 방향',side),label('지정 가격 (원)',price),label('수량 (주)',quantity),output);
 for(const el of [price,quantity,side]){el.disabled=d.state==='unavailable';el.addEventListener('input',estimate);el.addEventListener('change',estimate);}
 right.append(form);a.replaceWith(left);b.replaceWith(right);panels.forEach(p=>p.dataset.marketAttached='true');if(d.state==='unavailable'){output.dataset.estimateState='unavailable';output.textContent='호가 기록 없음 · 계산 불가';}else estimate();return true;
}
export const MARKET_DEPTH_CSS='.market-view,.market-order{display:grid;gap:var(--kit-sp-near);min-width:0;overflow-wrap:anywhere}.market-note{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}.market-scroll{overflow:auto;max-width:100%;min-width:0}.market-view table{width:100%;min-width:340px;border-collapse:collapse;font-variant-numeric:tabular-nums;text-align:end}.market-view caption{text-align:start;font-weight:650;padding-block:var(--kit-sp-near)}.market-view :is(th,td){padding:var(--kit-sp-tight);border-block-end:1px solid var(--kit-border);white-space:nowrap;font-size:max(14px,var(--kit-t-small))}.market-view th:first-child{text-align:start}.market-view button,.market-view input,.market-view select{box-sizing:border-box;max-width:100%;min-width:0;min-height:44px;border:1px solid var(--kit-border);border-radius:var(--kit-radius);color:var(--kit-text);background:var(--kit-surface);padding:var(--kit-sp-tight);font:inherit}.market-view button{cursor:pointer}.market-depth{position:relative;isolation:isolate}.market-depth-bar{position:absolute;inset:3px 0 3px auto;z-index:-1;opacity:.2;background:var(--kit-muted)}[data-book-side=ask] .market-depth-bar{background:var(--kit-action)}[data-book-side=bid] .market-depth-bar{background:var(--kit-success)}.market-spread{text-align:center;background:var(--kit-soft);font-weight:600}.market-order{border-block-start:1px solid var(--kit-border);padding-block-start:var(--kit-sp-near)}.market-order label{display:grid;gap:var(--kit-sp-tight);min-width:0}.market-order h4{font-size:max(16px,var(--kit-t-sub));margin:0}.market-view :focus-visible{outline:2px solid var(--kit-focus);outline-offset:-2px}.market-view [data-market-state]{padding:var(--kit-sp-tight) var(--kit-sp-near);border-inline-start:3px solid var(--kit-border);background:var(--kit-soft)}.market-view [data-market-state=delayed]{border-inline-start-color:var(--kit-warning)}.market-view [data-market-state=unavailable]{border-inline-start-color:var(--kit-danger)}.market-scroll{max-block-size:28rem;scrollbar-gutter:stable}.market-view thead th{position:sticky;inset-block-start:0;z-index:1;background:var(--kit-surface);box-shadow:0 1px 0 var(--kit-border)}.market-book [data-best-level=true] th,.market-book [data-best-level=true] button{font-weight:750}.market-book [data-best-level=true]{background:var(--kit-soft)}.market-book button{font-variant-numeric:tabular-nums}.market-estimate{margin:0;padding:var(--kit-sp-item);background:var(--kit-soft);border:1px solid var(--kit-border);border-radius:var(--kit-radius);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;font-weight:650}.market-estimate[data-estimate-state=invalid]{border-inline-start:3px solid var(--kit-danger)}.market-estimate[data-estimate-state=unavailable]{border-inline-start:3px solid var(--kit-muted)}';
