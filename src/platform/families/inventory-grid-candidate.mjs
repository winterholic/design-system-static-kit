// EXP-01 internal candidate. Not a registered material or public API.
function integer(raw,min,max){if(typeof raw!=='string'||! /^(0|[1-9]\d*)$/.test(raw))return null;const n=Number(raw);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:null}

function normalizeInventory(input){
  const fail=msg=>{throw new TypeError(msg)};
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['title','rows'].includes(k)))fail('Invalid inventory input');
  const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
  if(!text(input.title,100)||!Array.isArray(input.rows)||input.rows.length>40)fail('Invalid inventory title or row count');
  const ids=new Set();
  return {title:input.title,rows:input.rows.map(r=>{
    if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['id','sku','name','location','available','quantity','locked','issue'].includes(k)))fail('Invalid row shape');
    if(typeof r.id!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(r.id)||ids.has(r.id))fail('Invalid or duplicate row id');
    ids.add(r.id);
    if(!text(r.sku,64)||!text(r.name,120)||!text(r.location,80))fail('Invalid row text');
    if(!Number.isSafeInteger(r.available)||r.available<0||r.available>1000000||!Number.isSafeInteger(r.quantity)||r.quantity<0||r.quantity>r.available)fail('Invalid row quantity');
    if(r.locked!==undefined&&typeof r.locked!=='boolean')fail('Invalid row lock');
    if(r.issue!==undefined&&!text(r.issue,160))fail('Invalid row issue');
    return {id:r.id,sku:r.sku,name:r.name,location:r.location,available:r.available,quantity:r.quantity,locked:r.locked??false,issue:r.issue??''};
  })};
}

function escapeText(value){return String(value).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));}

function renderInventoryCandidate(input,id='inventory-candidate'){
  const data=normalizeInventory(input),e=escapeText;
  if(typeof id!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(id))throw new TypeError('Invalid instance id');
  const body=data.rows.map(r=>`<tr data-inv-row="${e(r.id)}" data-available="${r.available}" data-original="${r.quantity}" data-current="${r.quantity}"${r.locked?' data-locked':''}>
<th scope="row"><span class="inv-sku">${e(r.sku)}</span><span class="inv-name">${e(r.name)}</span></th>
<td>${e(r.location)}</td><td class="inv-number">${r.available}</td>
<td class="inv-number"><span data-inv-value>${r.quantity}</span><input hidden data-inv-input type="text" inputmode="numeric" maxlength="7" aria-label="${e(r.sku)} 조정 수량" aria-describedby="${id}-${r.id}-error" value="${r.quantity}"><span class="inv-error" id="${id}-${r.id}-error" data-inv-error></span></td>
<td><span data-inv-state>${r.locked?'읽기 전용':r.issue?'확인 필요':'미변경'}</span>${r.issue?`<small class="inv-issue">${e(r.issue)}</small>`:''}</td>
<td class="inv-actions"><button type="button" data-inv-edit disabled>편집<span class="inv-sr"> ${e(r.sku)}</span></button><button type="button" data-inv-apply hidden aria-label="${e(r.sku)} 적용">적용</button><button type="button" data-inv-cancel hidden aria-label="${e(r.sku)} 취소">취소</button></td></tr>`).join('');
  return `<section class="inv-candidate" data-inv-root aria-labelledby="${id}-title"><header class="inv-head"><div><p class="inv-eyebrow">재고 운영 / 로컬 견본</p><h2 id="${id}-title">${e(data.title)}</h2><p>수량을 수정하고 행별로 적용하거나 취소합니다. 서버에 저장하지 않습니다.</p></div><p class="inv-count" data-inv-count role="status">${data.rows.length}건 · 변경 0건</p></header>
<div class="inv-scroll" data-layout-scroll role="region" aria-label="재고 조정 표" tabindex="0"><table><thead><tr><th scope="col">SKU / 품목</th><th scope="col">보관 위치</th><th scope="col">가용 수량</th><th scope="col">조정 수량</th><th scope="col">상태</th><th scope="col">작업</th></tr></thead><tbody>${body||'<tr><td colspan="6" class="inv-empty">조정할 재고가 없습니다.</td></tr>'}</tbody></table></div>
<p class="inv-foot" data-inv-live role="status" aria-live="polite">로컬 변경만 표시합니다.</p></section>`;
}

function attachInventoryCandidate(root){
  if(!root||!root.matches('[data-inv-root]'))throw new TypeError('Inventory root required');
  if(root.dataset.invAttached==='true')return;
  root.dataset.invAttached='true';
  for(const row of root.querySelectorAll('[data-inv-row]:not([data-locked])'))row.querySelector('[data-inv-edit]').disabled=false;
  const q=(row,key)=>row.querySelector('[data-inv-'+key+']');
  const announce=msg=>q(root,'live').textContent=msg;
  const updateCount=()=>{const rows=[...root.querySelectorAll('[data-inv-row]')];q(root,'count').textContent=rows.length+'건 · 변경 '+rows.filter(r=>r.dataset.current!==r.dataset.original).length+'건'};
  function close(row){q(row,'input').hidden=true;q(row,'value').hidden=false;q(row,'edit').hidden=false;q(row,'apply').hidden=true;q(row,'cancel').hidden=true;q(row,'input').removeAttribute('aria-invalid');q(row,'error').textContent='';q(row,'edit').focus();}
  function edit(row){if(row.hasAttribute('data-locked'))return;const input=q(row,'input');input.value=row.dataset.current;input.hidden=false;q(row,'value').hidden=true;q(row,'edit').hidden=true;q(row,'apply').hidden=false;q(row,'cancel').hidden=false;input.focus();input.select();}
  function cancel(row){close(row);announce('편집을 취소했습니다.');}
  function apply(row){const input=q(row,'input'),n=integer(input.value,0,Number(row.dataset.available));if(n===null){input.setAttribute('aria-invalid','true');q(row,'error').textContent='0~'+row.dataset.available+' 사이의 정수를 입력하세요.';input.focus();announce('수량을 확인하세요.');return;}
    row.dataset.current=String(n);q(row,'value').textContent=String(n);
    q(row,'state').textContent=row.dataset.current===row.dataset.original?(row.querySelector('.inv-issue')?'확인 필요':'미변경'):'로컬 변경';
    close(row);updateCount();announce('수량을 로컬에 반영했습니다. 서버 저장은 하지 않았습니다.');
    root.dispatchEvent(new CustomEvent('kit-inventory-preview-change',{bubbles:true,detail:{id:row.dataset.invRow,quantity:n}}));
  }
  root.addEventListener('click',event=>{const b=event.target.closest('button');if(!b||!root.contains(b)||b.disabled)return;const row=b.closest('[data-inv-row]');if(!row||row.hasAttribute('data-locked')||b.hidden)return;if(b.hasAttribute('data-inv-edit'))edit(row);else if(b.hasAttribute('data-inv-cancel'))cancel(row);else if(b.hasAttribute('data-inv-apply'))apply(row)});
  root.addEventListener('keydown',event=>{const input=event.target.closest('[data-inv-input]');if(!input||!root.contains(input)||input.hidden||event.isComposing||event.keyCode===229)return;const row=input.closest('[data-inv-row]');if(event.key==='Escape'){event.preventDefault();cancel(row)}else if(event.key==='Enter'){event.preventDefault();apply(row)}});
}

const INVENTORY_CANDIDATE_CSS = ".inv-candidate{font:inherit;color:var(--kit-text);background:var(--kit-surface);min-width:0;width:100%;max-width:100%;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-item);border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-item)}\n.inv-candidate [hidden]{display:none!important}.inv-head{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--kit-sp-item);flex-wrap:wrap}.inv-head h2{font:600 var(--kit-t-sub)/1.3 var(--kit-heading);margin:0}.inv-head p,.inv-foot{margin:0;color:var(--kit-muted);font-size:max(14px,var(--kit-t-small));overflow-wrap:anywhere}.inv-head .inv-eyebrow{font-size:max(14px,var(--kit-t-caption));font-weight:600;margin-bottom:var(--kit-sp-tight)}.inv-count{font-variant-numeric:tabular-nums;white-space:nowrap}\n.inv-scroll{min-width:0;width:100%;box-sizing:border-box;max-width:100%;max-height:26rem;overflow:auto;border:1px solid var(--kit-border)}.inv-scroll table{border-collapse:separate;border-spacing:0;width:100%;min-width:52rem;font-size:max(14px,var(--kit-t-small))}.inv-scroll th,.inv-scroll td{padding:var(--kit-sp-near);border-bottom:1px solid var(--kit-border);text-align:start;vertical-align:middle;background:var(--kit-surface)}.inv-scroll thead th{position:sticky;top:0;z-index:2;background:var(--kit-sunken);font-weight:600;white-space:nowrap}.inv-scroll tr>th:first-child{position:sticky;left:0;z-index:1;min-width:10rem;max-width:14rem;border-right:1px solid var(--kit-border)}.inv-scroll thead th:first-child{z-index:3}.inv-sku,.inv-name,.inv-issue,.inv-error{display:block;overflow-wrap:anywhere}.inv-sku{font-family:var(--kit-mono);font-weight:600}.inv-name,.inv-issue{font-size:max(14px,var(--kit-t-caption));color:var(--kit-muted)}.inv-error{color:var(--kit-danger);max-width:12rem}.inv-scroll td.inv-number{text-align:end;font-variant-numeric:tabular-nums;white-space:nowrap}.inv-number input{width:7ch;text-align:end}.inv-actions{white-space:nowrap}.inv-actions button+button{margin-inline-start:var(--kit-sp-tight)}.inv-candidate button,.inv-candidate input{font:inherit;color:var(--kit-text);background:var(--kit-surface);border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-tight) var(--kit-sp-near);min-height:32px;position:relative;box-sizing:border-box}.inv-candidate button[data-inv-apply]{background:var(--kit-action);color:var(--kit-onAction)}.inv-candidate button:disabled{opacity:.55;cursor:not-allowed}.inv-candidate :is(button,input,.inv-scroll):focus-visible{outline:2px solid var(--kit-focus);outline-offset:-2px}.inv-candidate input[aria-invalid=true]{border-color:var(--kit-danger)}.inv-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.inv-scroll .inv-empty{text-align:center;padding:var(--kit-sp-item)}@media(max-width:640px){.inv-candidate button,.inv-candidate input{min-height:44px}.inv-scroll tr>th:first-child{min-width:8rem;max-width:10rem}}";
export {integer, normalizeInventory, renderInventoryCandidate, attachInventoryCandidate, INVENTORY_CANDIDATE_CSS};
