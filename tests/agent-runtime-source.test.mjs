import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {assembleAgentRun} from '../src/service/index.mjs';
import * as runtime from '../src/platform/families/agent-runtime-source.generated.mjs';
test('canonical agent runtime matches authored functions and static bundle exactly',()=>{
 const r=spawnSync(process.execPath,['scripts/generate-agent-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 const path='platform/families/agent-runtime-source.generated.mjs';assert.equal(readFileSync('src/'+path,'utf8'),readFileSync('site/src/'+path,'utf8'));
 for(const fn of Object.values(runtime))assert.equal(typeof new Function('return ('+fn+')')(),'function');
});
test('exact agent runtime bytes are independent of bundler function serialization',()=>{
 const r=assembleAgentRun({preset:'branching',mode:'dark'});assert.equal(r.ok,true,JSON.stringify(r.errors));
 for(const fn of Object.values(runtime))assert.ok(r.value.standalone.includes(fn),'canonical function not embedded');
 const replay=assembleAgentRun(r.value.envelope);assert.equal(replay.value.standalone,r.value.standalone);
});
