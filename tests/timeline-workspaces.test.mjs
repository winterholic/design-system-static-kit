import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeTimeline,planTimeline,timelineTimeLabel} from '../src/platform/families/timeline-model.mjs';
import {assembleTimeline,replayTimeline} from '../src/platform/families/timeline-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {projectTimeline as p,reservationTimeline as r,mediaTimeline as m,emptyTimeline} from './fixtures/timeline-fixtures.mjs';
test('project overlap is allowed; premature dependency is reported separately',()=>{
 const x=planTimeline(p);assert.deepEqual(x.issues,[{kind:'dependency',ids:['spec','build'],label:'선행 종료 전 시작'}]);
 assert.equal(x.tracks.find(t=>t.id==='engineering').lanes,2);
 assert.throws(()=>normalizeTimeline({...p,intervals:p.intervals.map(x=>x.id==='research'?{...x,dependsOn:['verify']}:x)}),/Cyclic/);
 assert.throws(()=>normalizeTimeline({...p,origin:'2026-02-30T09:00:00+09:00'}),/calendar/);
 assert.equal(timelineTimeLabel(p,1440),'12/15 09:00');
});
test('half-open reservation collisions exclude cancellation and empty tracks; media is relative',()=>{
 assert.deepEqual(planTimeline(r).issues,[{kind:'overlap',ids:['r1','r2'],label:'자원 예약 충돌'}]);
 assert.equal(planTimeline(r).tracks.find(t=>t.id==='room-b').intervals.length,0);
 assert.deepEqual(planTimeline(m).issues,[{kind:'overlap',ids:['intro','demo'],label:'트랙 겹침'}]);
 assert.equal(timelineTimeLabel(m,85),'01:25');assert.equal(planTimeline(emptyTimeline).issues.length,0);
 assert.throws(()=>normalizeTimeline({...r,intervals:[{...r.intervals[0],end:541}]}),/interval/);
 assert.throws(()=>normalizeTimeline({...r,origin:'2026-12-14T09:00:00'}),/offset/);
});
test('all three domain snapshots assemble real Core and replay deterministic enhanced HTML',()=>{
 for(const x of [p,r,m,emptyTimeline])for(const mode of ['light','dark']){
  const out=assembleTimeline(x,{mode});assert.equal(out.ok,true,JSON.stringify(out.errors));const v=out.value;
  assert.equal(compileBlueprint(v.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayTimeline(JSON.parse(JSON.stringify(v.envelope))).value,v);
 }
 const generated=spawnSync(process.execPath,['scripts/generate-timeline-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(generated.status,0,generated.stderr);
});
