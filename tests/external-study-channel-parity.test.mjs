import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assembleExternalStudy,EXTERNAL_STUDY_PRESETS,EXTERNAL_STUDY_DOMAIN_PRESETS,EXTERNAL_STUDY_COMPOSITION_PRESET,EXTERNAL_STUDY_INTERACTIVE_PRESET} from '../src/service/index.mjs';
import {runPlatformCommand} from '../scripts/platform-cli.mjs';
import {mcpConnect,rest} from './channel-support.mjs';
import {buildOpenApi} from '../apps/web/lib/api/openapi.mjs';
test('external studies preserve source and identical Core/REST/MCP/CLI results',async()=>{
 const client=await mcpConnect('modern');try{
 const cases=[{version:1,preset:'border-beam',mode:'light'},{version:1,preset:'gesture',mode:'dark'},{version:1,preset:'unknown',mode:'light'},{version:1,preset:'gesture',mode:'dark',css:'bad'}];
 for(const [i,q] of cases.entries()){
 const core=assembleExternalStudy(q);assert.equal(core.ok,i<2,JSON.stringify(core.errors));
 const viaRest=await rest('POST','/api/v1/platform/external-study',{body:q});
 const viaMcp=await client.callTool({name:'assemble_external_study',arguments:q});
 assert.equal(viaRest.status,core.ok?200:400);
 assert.deepEqual(viaRest.json,JSON.parse(JSON.stringify(core)));
 assert.deepEqual(viaMcp.structuredContent,JSON.parse(JSON.stringify(core)));
 assert.deepEqual(runPlatformCommand('external-study',q),core);
 if(core.ok){assert.ok(core.value.externalStudy.noticeText.includes(i===0?'MIT License':'Apache License'));assert.ok(core.value.standalone.includes('Third-party source and licenses'));assert.deepEqual(assembleExternalStudy(core.value.envelope),core);}
 }
 }finally{await client.close();}
 const op=buildOpenApi().paths['/api/v1/platform/external-study'].post;
 assert.deepEqual(op.requestBody.content['application/json'].schema.properties.preset.enum,[...EXTERNAL_STUDY_PRESETS,...EXTERNAL_STUDY_DOMAIN_PRESETS.map(p=>p.id),EXTERNAL_STUDY_COMPOSITION_PRESET,EXTERNAL_STUDY_INTERACTIVE_PRESET]);
});

test('domain recipe Core, REST, MCP and CLI exact parity',async()=>{
 const client=await mcpConnect('modern');try{
 for(const q of [...EXTERNAL_STUDY_DOMAIN_PRESETS.map(p=>({version:1,preset:p.id,mode:'dark'})),{version:1,preset:'domain:developer-review',mode:'light',content:{html:'bad'}}]){
 const core=assembleExternalStudy(q);assert.equal(core.ok,!Object.hasOwn(q,'content'),JSON.stringify(core.errors));
 const viaRest=await rest('POST','/api/v1/platform/external-study',{body:q}),viaMcp=await client.callTool({name:'assemble_external_study',arguments:q});
 assert.equal(viaRest.status,core.ok?200:400);assert.deepEqual(viaRest.json,JSON.parse(JSON.stringify(core)));assert.deepEqual(viaMcp.structuredContent,JSON.parse(JSON.stringify(core)));assert.deepEqual(runPlatformCommand('external-study',q),core);
 }
 }finally{await client.close();}
});
test('surface composition parity and refusal',async()=>{const client=await mcpConnect('modern');try{for(const [i,items] of [['hexagon-pattern','light-rays'],['noise-texture','progressive-blur']].entries()){const q={version:1,preset:EXTERNAL_STUDY_COMPOSITION_PRESET,mode:'dark',content:{layout:'stack',items}},core=assembleExternalStudy(q);assert.equal(core.ok,i===0);const viaRest=await rest('POST','/api/v1/platform/external-study',{body:q}),viaMcp=await client.callTool({name:'assemble_external_study',arguments:q});assert.equal(viaRest.status,core.ok?200:400);assert.deepEqual(viaRest.json,JSON.parse(JSON.stringify(core)));assert.deepEqual(viaMcp.structuredContent,JSON.parse(JSON.stringify(core)));assert.deepEqual(runPlatformCommand('external-study',q),core);}}finally{await client.close();}});
test('interactive composition channel parity',async()=>{const client=await mcpConnect('modern');try{for(const [i,items] of [['dock','dock','animated-circular-progress-bar'],['gesture']].entries()){const q={version:1,preset:EXTERNAL_STUDY_INTERACTIVE_PRESET,mode:'dark',content:{layout:'grid',items}},core=assembleExternalStudy(q);assert.equal(core.ok,i===0);const viaRest=await rest('POST','/api/v1/platform/external-study',{body:q}),viaMcp=await client.callTool({name:'assemble_external_study',arguments:q});assert.equal(viaRest.status,core.ok?200:400);assert.deepEqual(viaRest.json,JSON.parse(JSON.stringify(core)));assert.deepEqual(viaMcp.structuredContent,JSON.parse(JSON.stringify(core)));assert.deepEqual(runPlatformCommand('external-study',q),core);}}finally{await client.close();}});
