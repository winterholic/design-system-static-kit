import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tableTree} from '../src/platform/families/data-display.mjs';
import {normalizeIdeWorkspace} from '../src/platform/families/ide-workspace-model.mjs';
import {ideFixture} from './fixtures/ide-workspace-fixture.mjs';

const render=items=>tableTree.render({id:'test-tree',props:{state:'ready'},content:{title:'Tree',items},resolve:()=>({}),uid:s=>'test-'+s});
const count=(html,re)=>(html.match(re)||[]).length;

test('indexed tree traversal preserves sibling input order, preorder ids and escaping',()=>{
 const items=[{id:'child-2',parent:'root',label:'Two'},{id:'root',label:'Root'},{id:'child-1',parent:'root',label:'<One &>'},{id:'grandchild',parent:'child-1',label:'Grandchild'},{id:'other',label:'Other'}];
 const html=render(items);
 const ids=[...html.matchAll(/<button[^>]* id="([^"]+)" role="treeitem"/g)].map(m=>m[1]);
 assert.deepEqual(ids,['test-tree-tree-0','test-tree-tree-0-0','test-tree-tree-0-1','test-tree-tree-0-1-0','test-tree-tree-1']);
 assert.equal(count(html,/tabindex="0"/g),1);
 assert.equal(count(html,/role="group"/g),2);
 assert.ok(html.includes('&lt;One &amp;&gt;'));
 assert.equal(render(items),html);
});
test('wide and deep tree output contains every node exactly once',()=>{
 const wide=Array.from({length:2000},(_,i)=>({id:'n'+i,label:'Node '+i}));
 const deep=Array.from({length:400},(_,i)=>({id:'n'+i,label:'Node '+i,...(i?{parent:'n'+(i-1)}:{})}));
 for(const items of [wide,deep]){
  const html=render(items);
  assert.equal(count(html,/role="treeitem"/g),items.length);
  assert.equal(count(html,/tabindex="0"/g),1);
  const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
 }
 assert.ok(render(deep).includes('aria-level="400"'));
});
test('indexed traversal still rejects invalid and unreachable trees',()=>{
 for(const items of [[],[{id:'a',parent:'a'}],[{id:'a'},{id:'a'}],[{id:'a',parent:'missing'}],[{id:'root'},{id:'a',parent:'b'},{id:'b',parent:'a'}]])assert.throws(()=>render(items),TypeError);
});
test('IDE binding order matches the renderer even when directory insertion is interleaved',()=>{
 const files=[{id:'first',path:'a/one.js',before:'a',after:'b'},{id:'second',path:'b/two.js',before:'a',after:'b'},{id:'third',path:'a/three.js',before:'a',after:'b'}];
 const d=normalizeIdeWorkspace({...ideFixture,files,selected:'third',logs:[]});
 assert.deepEqual(d.order,[null,'first','third',null,'second']);
 const html=render(d.items);
 assert.ok(html.indexOf('one.js')<html.indexOf('three.js'));
 assert.ok(html.indexOf('three.js')<html.indexOf('two.js'));
});
