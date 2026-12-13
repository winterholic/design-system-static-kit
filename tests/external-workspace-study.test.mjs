import test from 'node:test';import assert from 'node:assert/strict';
import {workspaceStudyContent,workspaceStudy,WORKSPACE_STUDY_PRESETS} from '../src/platform/external-study/workspace.mjs';
import {assembleExternalStudy,EXTERNAL_STUDY_PRESETS} from '../src/service/index.mjs';
test('workspace inputs canonical, bounded and inert',()=>{
 const bad=[['terminal',{lines:['a','']}],['terminal',{lines:Array(13).fill('a')}],['dock',{items:[,'a']}],['lens',{label:'a',css:'bad'}],['code-comparison',{filename:'a',before:'a'.repeat(2401),after:'b'}]];
 for(const [p,c] of bad)assert.throws(()=>workspaceStudyContent(p,c));
 const html=workspaceStudy('code-comparison',{filename:'<script>',before:'<img onerror=x>',after:'</script>'}).html;assert.doesNotMatch(html,/<script|<img/i);assert.match(html,/&lt;img/);
 assert.equal(new Set(EXTERNAL_STUDY_PRESETS).size,EXTERNAL_STUDY_PRESETS.length);
});
for(const preset of WORKSPACE_STUDY_PRESETS)for(const mode of ['light','dark'])test('workspace Core '+preset+' '+mode,()=>{const r=assembleExternalStudy({version:1,preset,mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.deepEqual(r,assembleExternalStudy(r.value.envelope));assert.equal(r.value.externalStudy.provenance[0].id,'magic-ui-'+preset);assert.match(r.value.externalStudy.noticeText,/MIT License/);assert.ok(r.value.html.includes('data-ext-workspace="'+preset+'"'));});
test('workspace custom content and replay; rejects other preset content',()=>{const content={items:['검토','배포']};const r=assembleExternalStudy({version:1,preset:'dock',mode:'dark',content});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.deepEqual(r.value.envelope.content,content);assert.match(r.value.html,/검토/);assert.deepEqual(r,assembleExternalStudy(r.value.envelope));assert.equal(assembleExternalStudy({version:1,preset:'gesture',mode:'light',content}).ok,false);});
