// EXP-02B internal composition model. Files and diagnostics are supplied snapshots.
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const validId=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(x);
const text=(s,max)=>typeof s==='string'&&s.length<=max;
const fail=m=>{throw new TypeError(m)};
export function normalizeIdeWorkspace(input){
 if(!exact(input,['title','files','selected','logs'])||!text(input.title,100)||!input.title.trim()||!Array.isArray(input.files)||input.files.length<1||input.files.length>16||!Array.isArray(input.logs)||input.logs.length>80)fail('Invalid workspace');
 const ids=new Set(),paths=new Set();
 const files=input.files.map(f=>{
  if(!exact(f,['id','path','before','after'])||!validId(f.id)||ids.has(f.id)||!text(f.path,180)||!f.path.split('/').every(s=>/^[A-Za-z0-9_.-]+$/.test(s)&&s!=='.'&&s!=='..')||paths.has(f.path)||!text(f.before,6000)||!text(f.after,6000)||f.before.split('\n').length>150||f.after.split('\n').length>150)fail('Invalid file');
  ids.add(f.id);paths.add(f.path);return {...f};
 });
 if(!ids.has(input.selected))fail('Selected file not found');
 const logIds=new Set();
 const logs=input.logs.map(l=>{
  if(!exact(l,['id','fileId','time','level','message'])||!validId(l.id)||logIds.has(l.id)||!ids.has(l.fileId)||!text(l.time,30)||!l.time.trim()||!['INFO','WARN','ERROR'].includes(l.level)||!text(l.message,300)||!l.message.trim())fail('Invalid diagnostic');
  logIds.add(l.id);return {...l};
 });
 const dirs=new Map(),items=[],fileNodes={};
 for(const f of files){
  const parts=f.path.split('/');let prefix='',parent='';
  for(const part of parts.slice(0,-1)){
   prefix+=(prefix?'/':'')+part;
   if(paths.has(prefix))fail('File-directory conflict');
   if(!dirs.has(prefix)){const id='dir-'+dirs.size;dirs.set(prefix,id);items.push({id,...(parent?{parent}:{}),label:part});}
   parent=dirs.get(prefix);
  }
  const id='file-'+f.id;items.push({id,...(parent?{parent}:{}),label:parts.at(-1)});fileNodes[id]=f.id;
 }
 // Match the existing tree renderer's preorder, never use display text as identity.
 const byParent=new Map();for(const n of items){const key=n.parent??'';if(!byParent.has(key))byParent.set(key,[]);byParent.get(key).push(n);}
 const order=[],stack=[...(byParent.get('')??[])].reverse();
 while(stack.length){const n=stack.pop();order.push(fileNodes[n.id]??null);const children=byParent.get(n.id)??[];for(let i=children.length-1;i>=0;i--)stack.push(children[i]);}
 return {title:input.title,files,selected:input.selected,logs,items,order};
}
export function idePageRequest(input,{mode='light'}={}){
 const d=normalizeIdeWorkspace(input);if(!['light','dark'].includes(mode))fail('Invalid mode');
 const f=d.files.find(f=>f.id===d.selected);
 const components=[
  {purpose:'purpose:table.tree',slot:'insights',id:'ide-files',content:{title:'파일 탐색기',items:d.items}},
  {purpose:'purpose:table.diff',slot:'insights',id:'ide-code',content:{title:f.path,beforeLabel:'기준 코드',afterLabel:'작업 초안',before:f.before||' ',after:f.after||' '}}
 ];
 if(d.logs.length)components.push({purpose:'purpose:table.log-viewer',slot:'detail',id:'ide-logs',content:{title:'기록된 진단',rows:d.logs.map(l=>({id:l.id,time:l.time,level:l.level,message:l.message}))}});
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:d.title,description:'파일 스냅샷 · 로컬 초안 편집 · 기록된 진단만 표시',kpis:[{label:'파일',value:String(d.files.length),unit:'개'},{label:'초기 변경',value:String(d.files.filter(f=>f.before!==f.after).length),unit:'개'},{label:'기록된 오류',value:String(d.logs.filter(l=>l.level==='ERROR').length),unit:'건'},{label:'기록된 진단',value:String(d.logs.length),unit:'건'}]},components};
}
