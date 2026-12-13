import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspaceResultCache} from '../features/platform/workspace-result-cache.mjs';
test('workspace cache retains only successful results within UTF-8 and entry budgets',()=>{
 const r={ok:true,value:{standalone:'한글'}},n=Buffer.byteLength(JSON.stringify(r),'utf8');
 const c=createWorkspaceResultCache({maxEntries:2,maxBytes:2*n});
 assert.equal(c.set('a',r),true);assert.equal(c.set('b',r),true);assert.equal(c.get('a'),r);
 assert.equal(c.set('c',r),true);assert.equal(c.get('b'),undefined);assert.equal(c.get('a'),r);
 assert.deepEqual(c.stats(),{entries:2,bytes:2*n});
 assert.equal(c.set('bad',{ok:false}),false);assert.equal(c.set('large',{ok:true,value:'x'.repeat(2*n)}),false);
 assert.deepEqual(c.stats(),{entries:2,bytes:2*n});
 assert.equal(c.set('a',{ok:true,value:''}),true);assert.ok(c.stats().bytes<2*n);
});
