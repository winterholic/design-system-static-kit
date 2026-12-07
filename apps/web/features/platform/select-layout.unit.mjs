import test from 'node:test';
import assert from 'node:assert/strict';
import {groupSelectOptions,sameSelectPlacement} from '../../ui/select-layout.mjs';

test('grouping preserves first-seen group order, original option identity and keyboard indices',()=>{
  const options=[{value:'a',group:'A'},{value:'b'},{value:'c',group:'B'},{value:'d',group:'A'},{value:'e'}];
  const groups=groupSelectOptions(options);
  assert.deepEqual(groups.map(g=>g.name),['A',null,'B']);
  assert.deepEqual(groups.map(g=>g.items.map(i=>i.index)),[[0,3],[1,4],[2]]);
  for(const group of groups)for(const item of group.items)assert.strictEqual(item.option,options[item.index]);
  assert.deepEqual(groupSelectOptions([]),[]);
});
test('placement comparison avoids redundant state updates but preserves all geometric changes',()=>{
  const base={mode:'popover',left:10,width:200,maxHeight:320,top:50};
  assert.equal(sameSelectPlacement(null,base),false);
  assert.equal(sameSelectPlacement(base,{...base}),true);
  for(const key of ['left','width','maxHeight','top'])assert.equal(sameSelectPlacement(base,{...base,[key]:base[key]+1}),false);
  assert.equal(sameSelectPlacement(base,{...base,top:undefined,bottom:50}),false);
  assert.equal(sameSelectPlacement(base,{mode:'sheet'}),false);
  assert.equal(sameSelectPlacement({mode:'sheet'},{mode:'sheet'}),true);
});
