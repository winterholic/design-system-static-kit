import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {editTimelineDraft} from '../src/platform/families/timeline-edit.mjs';
import {planTimeline} from '../src/platform/families/timeline-model.mjs';
import {assembleTimeline,TIMELINE_PRESETS} from '../src/service/index.mjs';
import {reservationTimeline as r,projectTimeline as p,mediaTimeline as m} from './fixtures/timeline-fixtures.mjs';
test('local time/track changes are atomic and reject new issues and locked tracks',()=>{
 const before=JSON.stringify(r),op={kind:'reschedule',id:'r2',trackId:'room-b',start:120,end:240};
 const next=editTimelineDraft(r,op);assert.equal(planTimeline(next).issues.length,0);assert.equal(JSON.stringify(r),before);
 assert.throws(()=>editTimelineDraft(r,{...op,trackId:'room-c'}),/잠긴/);
 assert.throws(()=>editTimelineDraft(r,{...op,id:'r3'}),/잠긴/);
 assert.throws(()=>editTimelineDraft(r,{...op,trackId:'room-a',start:180,end:280}),/새 충돌/);
 assert.throws(()=>editTimelineDraft(m,{...op,id:'music',trackId:'video',start:0,end:20}),/잠긴/);
 assert.throws(()=>editTimelineDraft(p,{...op,id:'verify',trackId:'qa',start:4320,end:5760}),/의존성/);
 assert.throws(()=>editTimelineDraft(r,{...op,start:540,end:541}),/interval/);
});
test('public time workspace exports versioned snapshot; canonical editor generator stays exact',()=>{
 for(const preset of TIMELINE_PRESETS)for(const mode of ['light','dark']){
  const result=assembleTimeline({preset:preset.id,mode});assert.equal(result.ok,true,JSON.stringify(result.errors));
  assert.deepEqual(assembleTimeline(result.value.envelope).value,result.value);
 }
 assert.equal(assembleTimeline({preset:'no',mode:'light'}).errors[0].code,'BAD_REQUEST');
 assert.equal(assembleTimeline({preset:'project',mode:'light',extra:1}).errors[0].code,'BAD_REQUEST');
 const check=spawnSync(process.execPath,['scripts/generate-timeline-editor-source.mjs','--check'],{encoding:'utf8'});assert.equal(check.status,0,check.stderr);
});
