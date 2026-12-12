import test from 'node:test';
import assert from 'node:assert/strict';
import {apiConsolePageRequest} from '../src/platform/families/api-console-page-adapter.mjs';
import {failedTrace,successTrace,pendingTrace} from './fixtures/api-console-fixtures.mjs';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
test('bounded trace adapter preserves failures, unknowns and zero-event states',()=>{
 const fail=apiConsolePageRequest(failedTrace);
 assert.equal(fail.content.kpis[0].value,'시간 초과');
 assert.equal(fail.content.kpis[1].value,'없음');
 assert.equal(fail.components[0].content.items.find(x=>x.key==='authorization').value,'[redacted]');
 assert.equal(fail.components[2].content.rows.at(-1).level,'ERROR');
 assert.equal(apiConsolePageRequest(successTrace).content.kpis[1].value,'200');
 const pending=apiConsolePageRequest(pendingTrace);
 assert.equal(pending.content.kpis[2].value,'미확정');
 assert.equal(pending.components.length,2);
 assert.ok(pending.components[1].content.items.some(x=>x.value==='기록 없음'));
 assert.deepEqual(fail,apiConsolePageRequest({...failedTrace,requestHeaders:[...failedTrace.requestHeaders].reverse()}));
});
test('reject raw secrets, invalid outcome, duplicate and nonmonotonic events',()=>{
 for(const input of [
  {...failedTrace,requestHeaders:[{name:'Authorization',value:'secret'}]},
  {...failedTrace,requestHeaders:['Authorization','authorization']},
  {...failedTrace,route:'/v1?a=secret'},
  {...failedTrace,body:'secret'},
  {...failedTrace,outcome:{kind:'timeout',status:200,elapsedMs:3000}},
  {...failedTrace,events:[...failedTrace.events].reverse()},
  {...failedTrace,events:[failedTrace.events[0],failedTrace.events[0]]},
  {...failedTrace,events:[{...failedTrace.events[0],message:'secret'}]},
  {...failedTrace,events:[{id:'a',elapsedMs:4000,kind:'timeout'}]}
 ])assert.throws(()=>apiConsolePageRequest(input),TypeError);
});
test('D05 actual page assembly uses two meaningful inspectors and real event rows; replay exact',()=>{
 for(const fixture of [failedTrace,successTrace,pendingTrace])for(const mode of ['light','dark']){
  const r=assembleDesign(apiConsolePageRequest(fixture,{mode}),{include:['standalone','css','blueprint']});
  assert.equal(r.ok,true,JSON.stringify(r.errors));
  const v=r.value.candidates[0].value;
  assert.equal((v.standalone.match(/data-purpose="table\.inspector"/g)??[]).length,2);
  assert.equal(v.standalone.includes('data-purpose="table.log-viewer"'),fixture.events.length>0);
  assert.ok(v.standalone.includes(fixture.traceId));
  assert.ok(v.standalone.includes('실제 HTTP 전송 없음'));
  if(fixture===failedTrace){assert.ok(v.standalone.includes('[redacted]'));assert.ok(v.standalone.includes('응답 시간 초과'));}
  if(fixture===pendingTrace)assert.ok(v.standalone.includes('기록 없음'));
  const replay=compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,v.standalone);assert.equal(replay.value.css,v.css);
 }
});
