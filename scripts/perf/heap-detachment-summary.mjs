// V8 heap snapshots encode node/edge records as flat arrays. Resolve the
// fields from metadata, never assume a fixed Chromium record stride.
const histogram=map=>[...map].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,30).map(([name,count])=>({name,count}));
const add=(map,key)=>map.set(key,(map.get(key)??0)+1);
export function summarizeDetachedHeap(data){
  const {snapshot:{meta},nodes,edges,strings}=data;
  const nf=meta.node_fields,ef=meta.edge_fields;
  const nt=meta.node_types[nf.indexOf('type')],et=meta.edge_types[ef.indexOf('type')];
  const nType=nf.indexOf('type'),nName=nf.indexOf('name'),nEdges=nf.indexOf('edge_count'),nSize=nf.indexOf('self_size'),nDetach=nf.indexOf('detachedness');
  const eType=ef.indexOf('type'),eName=ef.indexOf('name_or_index'),eTarget=ef.indexOf('to_node');
  if([nType,nName,nEdges,nSize,eType,eName,eTarget].some(i=>i<0)||!nt||!et)throw Error('Unsupported V8 snapshot metadata');
  const nativeNames=new Map(),detachedNames=new Map(),incoming=new Map(),detached=new Set();
  let detachedBytes=0,nativeCount=0;
  for(let i=0;i<nodes.length;i+=nf.length){
    const kind=nt[nodes[i+nType]],name=strings[nodes[i+nName]];
    if(kind!=='native')continue;
    nativeCount++;add(nativeNames,name);
    // V8 detachedness: 0 unknown, 1 attached, 2 detached.
    // Name fallback also works with earlier Chromium snapshot formats.
    if((nDetach>=0&&nodes[i+nDetach]===2)||name.startsWith('Detached ')){
      detached.add(i);add(detachedNames,name);detachedBytes+=nodes[i+nSize];
    }
  }
  let edge=0;
  for(let i=0;i<nodes.length;i+=nf.length){
    const count=nodes[i+nEdges];
    for(let j=0;j<count;j++,edge+=ef.length){
      const target=edges[edge+eTarget],type=et[edges[edge+eType]];
      if(type==='weak'||!detached.has(target)||detached.has(i))continue;
      const fromType=nt[nodes[i+nType]],fromName=strings[nodes[i+nName]];
      const raw=edges[edge+eName],label=['element','hidden'].includes(type)?'#index':strings[raw]??'#unknown';
      add(incoming,fromType+':'+fromName+' --'+type+':'+label+'--> '+strings[nodes[target+nName]]);
    }
  }
  if(edge!==edges.length)throw Error('Heap edge count mismatch');
  return {hasDetachedness:nDetach>=0,nativeCount,detachedCount:detached.size,detachedSelfBytes:detachedBytes,nativeNames:histogram(nativeNames),detachedNames:histogram(detachedNames),incoming:histogram(incoming)};
}
