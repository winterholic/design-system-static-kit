import test from 'node:test';
import assert from 'node:assert/strict';
import {API_WORKSPACE_PRESETS,IDE_WORKSPACE_PRESET} from '../apps/web/features/platform/workspace-presets.mjs';
import {apiConsolePageRequest} from '../src/platform/families/api-console-page-adapter.mjs';
import {failedTrace,successTrace,pendingTrace} from './fixtures/api-console-fixtures.mjs';
test('Studio workspace presets match the validated trace adapter byte for byte',()=>{
 for(const [id,fixture] of Object.entries({timeout:failedTrace,success:successTrace,pending:pendingTrace})){
  assert.deepEqual(API_WORKSPACE_PRESETS[id],apiConsolePageRequest(fixture));
  assert.ok(Buffer.from(JSON.stringify(API_WORKSPACE_PRESETS[id])).toString('base64url').length<=6000);
 }
});

// IDE model is on main (#23); the PR merge ref includes it.
import {idePageRequest} from '../src/platform/families/ide-workspace-model.mjs';
import {ideFixture} from './fixtures/ide-workspace-fixture.mjs';
test('IDE Studio preset matches the main model exactly',()=>{assert.deepEqual(IDE_WORKSPACE_PRESET,idePageRequest({...ideFixture,files:ideFixture.files.map(f=>({...f,path:f.path.replace(/^src\//,'app/')}))}));assert.ok(Buffer.from(JSON.stringify(IDE_WORKSPACE_PRESET)).toString('base64url').length<=6000);});
