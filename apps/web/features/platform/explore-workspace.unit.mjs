import test from 'node:test';
import assert from 'node:assert/strict';
import {readExploreView,exploreViewHref,exploreGroups} from '../explore/explore-workspace.mjs';
const rows=[{id:'a',pageType:'landing',pageTypeLabel:'Landing',styleId:'soft',styleLabel:'Soft'},{id:'b',pageType:'landing',pageTypeLabel:'Landing',styleId:'bold',styleLabel:'Bold'},{id:'c',pageType:'dashboard',pageTypeLabel:'Dashboard',styleId:'soft',styleLabel:'Soft'}];
test('browse workspaces preserve filter query and old default route',()=>{
  assert.equal(readExploreView(null),'gallery');
  assert.equal(readExploreView('unknown'),'gallery');
  assert.equal(exploreViewHref('gallery','type=landing&view=types'),'/explore?type=landing');
  assert.equal(exploreViewHref('types','type=landing&page=2'),'/explore?type=landing&page=2&view=types');
  assert.equal(exploreViewHref('compare'),'/explore/materials');
});
test('group inventory is exhaustive and representatives are existing rows',()=>{
  for(const view of ['types','styles']){
    const groups=exploreGroups(rows,view);
    assert.equal(groups.reduce((sum,g)=>sum+g.count,0),rows.length);
    assert.equal(groups.length,2);
    for(const g of groups) assert.ok(rows.includes(g.representative));
    assert.equal(groups[0].count,2);
  }
});
