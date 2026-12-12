// EXP-03E: editable plan is independent of recorded run events. Single typed input/output per node.
export function normalizeWorkflowDraft(input){
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(x);
 const kinds=['control','text','json',null];
 if(!exact(input,['nodes','edges'])||!Array.isArray(input.nodes)||input.nodes.length<1||input.nodes.length>8||!Array.isArray(input.edges)||input.edges.length>24)throw new TypeError('초안은 노드 1~8개, 연결 0~24개를 허용합니다.');
 const byId=new Map();
 for(const n of input.nodes){
  if(!exact(n,['id','label','input','output'])||!id(n.id)||byId.has(n.id)||typeof n.label!=='string'||!n.label.trim()||n.label.length>80||!kinds.includes(n.input)||!kinds.includes(n.output))throw new TypeError('유효하지 않은 노드 또는 포트입니다.');
  byId.set(n.id,{id:n.id,label:n.label,input:n.input,output:n.output});
 }
 const seen=new Set(),incoming=new Map([...byId.keys()].map(k=>[k,0])),outgoing=new Map([...byId.keys()].map(k=>[k,[]]));
 for(const e of input.edges){
  if(!exact(e,['from','to'])||!byId.has(e.from)||!byId.has(e.to)||e.from===e.to)throw new TypeError('연결할 노드가 없거나 자기 자신을 연결했습니다.');
  const key=e.from+'>'+e.to;
  if(seen.has(key))throw new TypeError('이미 존재하는 연결입니다.');
  const from=byId.get(e.from),to=byId.get(e.to);
  if(from.output===null||to.input===null||from.output!==to.input)throw new TypeError('출력·입력 포트의 유형이 일치하지 않습니다.');
  seen.add(key);incoming.set(e.to,incoming.get(e.to)+1);outgoing.get(e.from).push(e.to);
 }
 // Stable Kahn ordering with original input order as tie breaker.
 const order=[];
 while(order.length<byId.size){
  const next=[...byId.keys()].find(k=>incoming.get(k)===0&&!order.includes(k));
  if(!next)throw new TypeError('순환 연결은 허용하지 않습니다.');
  order.push(next);for(const k of outgoing.get(next))incoming.set(k,incoming.get(k)-1);
 }
 return {nodes:order.map(k=>byId.get(k)),edges:order.flatMap(to=>order.filter(from=>seen.has(from+'>'+to)).map(from=>({from,to})))};
}
export function editWorkflowDraft(input,operation){
 const d=normalizeWorkflowDraft(input);
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 if(!operation||typeof operation!=='object')throw new TypeError('초안 변경 명령이 필요합니다.');
 const op=operation;
 switch(op.kind){
  case 'add':
   if(!exact(op,['kind','node']))throw new TypeError('잘못된 추가 명령입니다.');
   d.nodes.push(op.node);break;
  case 'rename':
   if(!exact(op,['kind','id','label'])||!d.nodes.some(n=>n.id===op.id))throw new TypeError('이름을 변경할 노드가 없습니다.');
   d.nodes=d.nodes.map(n=>n.id===op.id?{...n,label:op.label}:n);break;
  case 'remove':
   if(!exact(op,['kind','id'])||!d.nodes.some(n=>n.id===op.id)||d.edges.some(e=>e.from===op.id||e.to===op.id))throw new TypeError('연결을 먼저 해제하세요.');
   d.nodes=d.nodes.filter(n=>n.id!==op.id);break;
  case 'connect':
   if(!exact(op,['kind','from','to']))throw new TypeError('잘못된 연결 명령입니다.');
   d.edges.push({from:op.from,to:op.to});break;
  case 'disconnect':
   if(!exact(op,['kind','from','to'])||!d.edges.some(e=>e.from===op.from&&e.to===op.to))throw new TypeError('해제할 연결이 없습니다.');
   d.edges=d.edges.filter(e=>e.from!==op.from||e.to!==op.to);break;
  default:throw new TypeError('지원하지 않는 초안 변경입니다.');
 }
 return normalizeWorkflowDraft(d);
}
export function workflowDraftFromRun(steps){
 return normalizeWorkflowDraft({nodes:steps.map(s=>({id:s.id,label:s.label,input:'control',output:'control'})),edges:steps.flatMap(s=>s.dependsOn.map(from=>({from,to:s.id})))});
}
