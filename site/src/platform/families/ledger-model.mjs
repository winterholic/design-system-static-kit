// Read-only synthetic KRW journal and statement reconciliation. No financial posting.
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const fail=m=>{throw new TypeError(m)};
export const ledgerMoney=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+'원';
export function normalizeLedger(input){
 if(!exact(input,['title','accounts','entries','statement','matches'])||!text(input.title,100)||!Array.isArray(input.accounts)||input.accounts.length<1||input.accounts.length>8||!Array.isArray(input.entries)||input.entries.length>8||!Array.isArray(input.statement)||input.statement.length>12||!Array.isArray(input.matches)||input.matches.length>12)fail('Invalid ledger snapshot');
 const accounts=new Map(),entries=new Map(),lines=new Map(),statement=new Map(),matches=[];
 for(const a of input.accounts){
  if(!exact(a,['id','label','kind'])||!id(a.id)||accounts.has(a.id)||!text(a.label,80)||!['bank','other'].includes(a.kind))fail('Invalid account');
  accounts.set(a.id,{...a});
 }
 for(const e of input.entries){
  if(!exact(e,['id','label','state','lines'])||!id(e.id)||entries.has(e.id)||!text(e.label,80)||!['posted','draft'].includes(e.state)||!Array.isArray(e.lines)||e.lines.length<2||e.lines.length>6)fail('Invalid journal entry');
  const rows=e.lines.map(l=>{
   if(!exact(l,['id','accountId','side','amount','note'])||!id(l.id)||lines.has(l.id)||!accounts.has(l.accountId)||!['debit','credit'].includes(l.side)||!int(l.amount,1,1000000000)||!text(l.note,120))fail('Invalid journal line');
   const line={...l};lines.set(l.id,{...line,entryId:e.id,state:e.state});return line;
  });
  // Preserve an imported imbalance as evidence, never auto-post or auto-adjust.
  entries.set(e.id,{...e,lines:rows});
 }
 for(const s of input.statement){
  if(!exact(s,['id','accountId','label','amount'])||!id(s.id)||statement.has(s.id)||accounts.get(s.accountId)?.kind!=='bank'||!text(s.label,80)||!int(s.amount,-1000000000,1000000000)||s.amount===0)fail('Invalid statement record');
  statement.set(s.id,{...s});
 }
 const usedLines=new Set(),usedStatements=new Set();
 for(const m of input.matches){
  if(!exact(m,['lineId','statementId'])||usedLines.has(m.lineId)||usedStatements.has(m.statementId))fail('Duplicate reconciliation reference');
  const l=lines.get(m.lineId),s=statement.get(m.statementId);
  if(!l||!s||l.state!=='posted'||accounts.get(l.accountId)?.kind!=='bank'||l.accountId!==s.accountId)fail('Invalid reconciliation reference');
  usedLines.add(m.lineId);usedStatements.add(m.statementId);matches.push({...m});
 }
 return {title:input.title,accounts:[...accounts.values()],entries:[...entries.values()],statement:[...statement.values()],matches};
}
export function planLedger(input){
 const d=normalizeLedger(input),accounts=new Map(d.accounts.map(a=>[a.id,a]));
 const entries=d.entries.map(e=>{
  const debit=e.lines.filter(l=>l.side==='debit').reduce((a,l)=>a+l.amount,0),credit=e.lines.filter(l=>l.side==='credit').reduce((a,l)=>a+l.amount,0);
  return {...e,debit,credit,difference:debit-credit,balanced:debit===credit};
 });
 const bankLines=entries.filter(e=>e.state==='posted').flatMap(e=>e.lines.filter(l=>accounts.get(l.accountId).kind==='bank').map(l=>({...l,entryId:e.id,signed:l.side==='debit'?l.amount:-l.amount})));
 const byLine=new Map(bankLines.map(l=>[l.id,l])),byStatement=new Map(d.statement.map(s=>[s.id,s])),usedLine=new Set(),usedStatement=new Set();
 const reconciliation=d.matches.map(m=>{
  const l=byLine.get(m.lineId),s=byStatement.get(m.statementId);usedLine.add(l.id);usedStatement.add(s.id);
  const difference=l.signed-s.amount;return {id:'match-'+l.id,lineId:l.id,statementId:s.id,accountId:l.accountId,ledgerAmount:l.signed,statementAmount:s.amount,difference,status:difference===0?'matched':'mismatch'};
 });
 for(const l of bankLines)if(!usedLine.has(l.id))reconciliation.push({id:'line-'+l.id,lineId:l.id,statementId:null,accountId:l.accountId,ledgerAmount:l.signed,statementAmount:null,difference:null,status:'ledger-only'});
 for(const s of d.statement)if(!usedStatement.has(s.id))reconciliation.push({id:'statement-'+s.id,lineId:null,statementId:s.id,accountId:s.accountId,ledgerAmount:null,statementAmount:s.amount,difference:null,status:'statement-only'});
 const posted=entries.filter(e=>e.state==='posted'),totals={debit:posted.reduce((a,e)=>a+e.debit,0),credit:posted.reduce((a,e)=>a+e.credit,0),unbalanced:entries.filter(e=>!e.balanced).length,unresolved:reconciliation.filter(r=>r.status!=='matched').length};
 return {...d,entries,bankLines,reconciliation,totals};
}
export function ledgerPageRequest(input,{mode='light'}={}){
 const p=planLedger(input),t=p.totals;if(!['light','dark'].includes(mode))fail('Invalid mode');
 const rec=p.reconciliation;
 // The base inspector summarizes; enhanced document exposes every line without truncation.
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:p.title,description:'합성 KRW 전표 및 명시적으로 연결된 은행 거래 · 실제 회계 처리 없음',kpis:[{label:'기록 차변',value:ledgerMoney(t.debit)},{label:'기록 대변',value:ledgerMoney(t.credit)},{label:'불균형 전표',value:String(t.unbalanced),unit:'건'},{label:'미해결 대사',value:String(t.unresolved),unit:'건'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'ledger-journal',content:{title:'전표 기록',items:p.entries.length?p.entries.map(e=>({key:e.label,value:(e.state==='posted'?'기록':'초안')+' · 차변 '+ledgerMoney(e.debit)+' / 대변 '+ledgerMoney(e.credit)+' · '+(e.balanced?'균형':'불균형')})):[{key:'전표',value:'기록 없음'}]}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'ledger-reconciliation',content:{title:'은행 거래 대사',items:['matched','mismatch','ledger-only','statement-only'].map((s,i)=>({key:['일치','금액 차이','원장만 있음','은행 기록만 있음'][i],value:String(rec.filter(r=>r.status===s).length)+'건'}))}}
 ]};
}
