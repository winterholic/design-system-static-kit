export function attachLedger(doc,p,api){
 const panels=[...doc.querySelectorAll('[data-purpose="table.inspector"]')];if(panels.length!==2||panels.some(x=>x.dataset.ledgerAttached))return false;
 const [a,b]=panels.map(x=>x.querySelector('.pf-inspector'));if(!a||!b)return false;
 const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const journal=make('section',undefined,'ledger-view');journal.setAttribute('aria-label','전표 원장');
 const reconcile=make('section',undefined,'ledger-view');reconcile.setAttribute('aria-label','거래 대사');
 const accounts=new Map(p.accounts.map(a=>[a.id,a])),bank=new Map(p.bankLines.map(l=>[l.id,l])),statement=new Map(p.statement.map(s=>[s.id,s]));
 const entryList=make('ul',undefined,'ledger-entries');entryList.setAttribute('aria-label','전표 목록');
 const selected=make('h4','선택 전표 없음'),entryStatus=make('p');entryStatus.setAttribute('role','status');
 const entryDetail=make('div',undefined,'ledger-entry-detail'),entryButtons=new Map();
 const money=n=>n===null?'기록 없음':api.ledgerMoney(n);
 const table=(title,columns,rows)=>{
  const t=make('table'),cap=make('caption',title),h=make('thead'),hr=make('tr'),body=make('tbody');
  for(const c of columns){const th=make('th',c);th.scope='col';hr.append(th);}h.append(hr);
  for(const cells of rows){const tr=make('tr');for(const [i,c] of cells.entries()){const td=make(i===0?'th':'td',c);if(i===0)td.scope='row';tr.append(td);}body.append(tr);}
  t.append(cap,h,body);const scroll=make('div',undefined,'ledger-scroll');scroll.setAttribute('role','region');scroll.setAttribute('aria-label',title);scroll.setAttribute('data-layout-scroll','');scroll.tabIndex=0;scroll.append(t);return scroll;
 };
 function choose(e){
  selected.textContent=e.label;entryStatus.dataset.balance=e.balanced?'balanced':'unbalanced';entryStatus.textContent=(e.state==='posted'?'원장 기록':'초안')+' · '+(e.balanced?'균형':'불균형 '+money(e.difference));
  const rows=e.lines.map(l=>[accounts.get(l.accountId).label,l.side==='debit'?money(l.amount):'—',l.side==='credit'?money(l.amount):'—',l.note]);
  rows.push(['합계',money(e.debit),money(e.credit),'차변 − 대변 '+money(e.difference)]);
  const detail=table('선택 전표 차변·대변',['계정','차변','대변','기록'],rows);detail.querySelector('tbody tr:last-child').dataset.ledgerTotal='true';entryDetail.replaceChildren(detail);
  for(const [id,btn] of entryButtons)btn.setAttribute('aria-pressed',String(id===e.id));
 }
 for(const e of p.entries){
  const li=make('li'),btn=make('button');btn.type='button';btn.dataset.entryId=e.id;btn.dataset.balance=e.balanced?'balanced':'unbalanced';
  btn.append(make('strong',e.label),make('span',(e.state==='posted'?'기록':'초안')+' · '+(e.balanced?'균형':'불균형 '+money(e.difference)),'ledger-note'));btn.addEventListener('click',()=>choose(e));entryButtons.set(e.id,btn);li.append(btn);entryList.append(li);
 }
 if(!p.entries.length)entryList.append(make('li','전표 기록 없음'));
 journal.append(make('p','기록 합계는 posted 전표만 집계합니다. 불균형 초안은 자동으로 조정하지 않습니다.','ledger-note'),entryList,selected,entryStatus,entryDetail);
 const filter=make('select'),filterLabel=make('label','대사 상태 필터');
 const states=[['all','전체'],['matched','일치'],['mismatch','금액 차이'],['ledger-only','원장만 있음'],['statement-only','은행 기록만 있음']];
 const labels=Object.fromEntries(states);
 for(const [id,label] of states){const o=make('option',label);o.value=id;filter.append(o);}
 filterLabel.append(filter);
 const recList=make('ul',undefined,'ledger-entries');recList.setAttribute('aria-label','대사 기록 목록');
 const recStatus=make('p','선택 기록 없음');recStatus.setAttribute('role','status');const facts=make('dl',undefined,'ledger-facts');let active=null;
 function render(){
  recList.replaceChildren();const visible=p.reconciliation.filter(r=>filter.value==='all'||r.status===filter.value);
  if(!visible.some(r=>r.id===active))active=null;
  for(const r of visible){const li=make('li'),btn=make('button');btn.type='button';btn.dataset.reconcileId=r.id;btn.dataset.reconcileState=r.status;btn.setAttribute('aria-pressed',String(r.id===active));
   const name=r.lineId?bank.get(r.lineId).note:statement.get(r.statementId).label;
   btn.append(make('strong',name),make('span',labels[r.status]+' · 원장 '+money(r.ledgerAmount)+' / 은행 '+money(r.statementAmount),'ledger-note'));
   btn.addEventListener('click',()=>{active=r.id;render();recList.querySelector('[aria-pressed=true]')?.focus();});li.append(btn);recList.append(li);
  }
  if(!visible.length)recList.append(make('li','해당 대사 기록 없음'));
  const r=visible.find(r=>r.id===active);recStatus.dataset.reconcileStatus=r?r.status:'unselected';recStatus.textContent=r?labels[r.status]:'선택 기록 없음';
  const rows=r?[['계정',accounts.get(r.accountId).label],['원장 전표',r.lineId?bank.get(r.lineId).entryId:'기록 없음'],['은행 거래',r.statementId??'기록 없음'],['원장 금액',money(r.ledgerAmount)],['은행 금액',money(r.statementAmount)],['차이',money(r.difference)]]:[];
  facts.replaceChildren(...rows.flatMap(([k,v])=>{const term=make('dt',k),value=make('dd',v);if(k==='차이'){term.dataset.ledgerDifference='true';value.dataset.ledgerDifference='true';}return [term,value];}));
 }
 filter.addEventListener('change',render);
 reconcile.append(make('p','명시 연결만 대사합니다. 미연결 금액은 0이 아니며 차이 금액은 원장 − 은행입니다.','ledger-note'),filterLabel,recList,recStatus,facts);
 a.replaceWith(journal);b.replaceWith(reconcile);panels.forEach(x=>x.dataset.ledgerAttached='true');if(p.entries.length)choose(p.entries[0]);render();return true;
}
export const LEDGER_CSS='.ledger-view{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--kit-sp-near);min-width:0;overflow-wrap:anywhere}.ledger-note{color:var(--kit-muted);font-size:max(14px,var(--kit-t-small))}.ledger-entries{min-width:0;grid-template-columns:minmax(0,1fr);list-style:none;margin:0;padding:0;display:grid;gap:var(--kit-sp-tight)}.ledger-view button,.ledger-view select{min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;background:var(--kit-surface);color:var(--kit-text);border:1px solid var(--kit-border);border-radius:var(--kit-radius);padding:var(--kit-sp-near);font:inherit;text-align:start;overflow-wrap:anywhere}.ledger-entries button{display:grid;gap:var(--kit-sp-tight);width:100%;cursor:pointer}.ledger-entries button[aria-pressed=true]{border-color:var(--kit-action);box-shadow:inset 0 0 0 1px var(--kit-action)}.ledger-entries [data-balance=unbalanced],.ledger-entries [data-reconcile-state=mismatch]{border-inline-start:3px solid var(--kit-danger)}.ledger-entry-detail{min-width:0;max-width:100%;width:100%}.ledger-scroll{display:block;overflow:auto;min-width:0;max-width:100%;width:100%;box-sizing:border-box}.ledger-view table{width:100%;min-width:380px;border-collapse:collapse;font-variant-numeric:tabular-nums}.ledger-view caption{text-align:start;font-weight:650;padding-block:var(--kit-sp-near)}.ledger-view :is(th,td){padding:var(--kit-sp-tight);border-block-end:1px solid var(--kit-border);text-align:start;font-size:max(14px,var(--kit-t-small))}.ledger-view td:nth-child(2),.ledger-view td:nth-child(3){text-align:end;white-space:nowrap}.ledger-view h4{margin:0;font-size:max(16px,var(--kit-t-sub))}.ledger-view label{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:var(--kit-sp-tight)}.ledger-facts{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:var(--kit-sp-near);margin:0;font-variant-numeric:tabular-nums}.ledger-facts dd{margin:0;overflow-wrap:anywhere}.ledger-view :focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}@media(max-width:640px){.ledger-facts{grid-template-columns:1fr}}.ledger-view [role=status]{margin:0;padding:var(--kit-sp-near);border-inline-start:3px solid var(--kit-border);background:var(--kit-soft);overflow-wrap:anywhere}.ledger-view [role=status][data-balance=unbalanced],.ledger-view [role=status][data-reconcile-status=mismatch]{border-inline-start-color:var(--kit-danger)}.ledger-view [role=status][data-balance=balanced],.ledger-view [role=status][data-reconcile-status=matched]{border-inline-start-color:var(--kit-success)}.ledger-view [role=status][data-reconcile-status=ledger-only],.ledger-view [role=status][data-reconcile-status=statement-only]{border-inline-start-color:var(--kit-warning)}.ledger-scroll{max-block-size:26rem;scrollbar-gutter:stable}.ledger-view thead th{position:sticky;inset-block-start:0;background:var(--kit-surface);z-index:1;box-shadow:0 1px 0 var(--kit-border)}.ledger-view [data-ledger-total=true]{font-weight:750;background:var(--kit-soft)}.ledger-facts{padding:var(--kit-sp-near);background:var(--kit-soft);border-radius:var(--kit-radius)}.ledger-facts dt{color:var(--kit-muted);overflow-wrap:anywhere}.ledger-facts [data-ledger-difference=true]{font-weight:750;border-block-start:1px solid var(--kit-border);padding-block-start:var(--kit-sp-near)}';
