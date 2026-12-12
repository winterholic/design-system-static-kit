// EXP-03C: deterministic bounded DAG layout; each edge is a declared dependency.
export function planAgentGraph(steps){
 if(!Array.isArray(steps)||steps.length<1||steps.length>8)throw new TypeError('Invalid graph size');
 const seen=new Map(),levels=[],edges=[];
 for(const s of steps){
  if(!s||typeof s.id!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(s.id)||seen.has(s.id)||!Array.isArray(s.dependsOn)||new Set(s.dependsOn).size!==s.dependsOn.length||s.dependsOn.some(d=>!seen.has(d)))throw new TypeError('Invalid graph dependency');
  const depth=s.dependsOn.length?1+Math.max(...s.dependsOn.map(d=>seen.get(d).depth)):0;
  const row=(levels[depth]??=[]).length;
  const node={id:s.id,depth,row};
  levels[depth].push(node);seen.set(s.id,node);
  for(const from of s.dependsOn)edges.push({from,to:s.id});
 }
 const nodes=[...seen.values()],columns=levels.length,rows=Math.max(...levels.map(l=>l.length));
 return {nodes,edges,columns,rows};
}
