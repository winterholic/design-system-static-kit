import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeIdeWorkspace,idePageRequest} from '../src/platform/families/ide-workspace-model.mjs';
import {assembleIdeWorkspace,replayIdeWorkspace} from '../src/platform/families/ide-workspace-adapter.mjs';
import {ideFixture} from './fixtures/ide-workspace-fixture.mjs';
test('IDE model binds tree preorder to file identity and keeps diagnostics scoped',()=>{
 const d=normalizeIdeWorkspace(ideFixture);assert.deepEqual(d.order.filter(Boolean),['reconcile','client','test']);
 assert.deepEqual(d.logs.map(l=>l.fileId),['reconcile','client']);
 assert.equal(idePageRequest(ideFixture).components.length,3);
 for(const bad of [{...ideFixture,selected:'missing'},{...ideFixture,files:[...ideFixture.files,{...ideFixture.files[0],id:'other'}]},{...ideFixture,logs:[{...ideFixture.logs[0],fileId:'missing'}]},{...ideFixture,files:[{...ideFixture.files[0],path:'../bad'}]}])assert.throws(()=>normalizeIdeWorkspace(bad),TypeError);
});
test('real Core IDE composition and deterministic extension replay, including script escaping',()=>{
 const input={...ideFixture,files:ideFixture.files.map((f,i)=>i?f:{...f,after:'</script><script>throw Error("unsafe")</script>'})};
 for(const mode of ['light','dark']){
  const r=assembleIdeWorkspace(input,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));
  assert.match(r.value.standalone,/data-purpose="table.tree"/);assert.match(r.value.standalone,/data-purpose="table.diff"/);assert.match(r.value.standalone,/data-purpose="table.log-viewer"/);
  assert.ok(!r.value.standalone.includes('</script><script>throw Error("unsafe")'));
  const replay=replayIdeWorkspace(JSON.parse(JSON.stringify(r.value)));assert.equal(replay.ok,true,JSON.stringify(replay.errors));assert.equal(replay.value.standalone,r.value.standalone);
 }
});
