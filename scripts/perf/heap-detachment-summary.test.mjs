import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeDetachedHeap} from './heap-detachment-summary.mjs';

test('snapshot metadata determines stride, detached count and strong incoming edge groups',()=>{
  const data={snapshot:{meta:{
    node_fields:['name','edge_count','detachedness','self_size','type'],
    node_types:['string','number','number','number',['object','native']],
    edge_fields:['to_node','name_or_index','type'],
    edge_types:['node','string_or_number',['property','weak','element']],
  }},strings:['Owner','Text','HTMLDivElement','current','weakRef','Detached HTMLAnchorElement'],
  nodes:[
    0,3,0,20,0, // owner
    1,0,2,10,1, // detached text
    2,0,1,30,1, // attached div
    5,0,0,40,1, // detached by native label
  ],edges:[5,3,0,15,4,1,15,0,2]};
  const out=summarizeDetachedHeap(data);
  assert.equal(out.nativeCount,3);
  assert.equal(out.detachedCount,2);
  assert.equal(out.detachedSelfBytes,50);
  assert.deepEqual(out.incoming,[{name:'object:Owner --element:#index--> Detached HTMLAnchorElement',count:1},{name:'object:Owner --property:current--> Text',count:1}]);
  assert.equal(out.detachedNames.length,2);
});
test('older snapshots can identify native detached labels without detachedness metadata',()=>{
  const out=summarizeDetachedHeap({snapshot:{meta:{node_fields:['type','name','self_size','edge_count'],node_types:[['native'],'string','number','number'],edge_fields:['type','name_or_index','to_node'],edge_types:[['property'],'string_or_number','node']}},nodes:[0,0,12,0],edges:[],strings:['Detached Text']});
  assert.equal(out.hasDetachedness,false);
  assert.equal(out.detachedCount,1);
});
