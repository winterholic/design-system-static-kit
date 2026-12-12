import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listWorkspaceSpecimens,assembleWorkspaceSpecimen,assembleWorkspaceBoard} from '../src/service/index.mjs';
import {runPlatformCommand} from '../scripts/platform-cli.mjs';
import {mcpConnect,rest} from './channel-support.mjs';
import {buildOpenApi} from '../apps/web/lib/api/openapi.mjs';
test('workspace discovery, specimen and board use identical service, REST, MCP and CLI envelopes',async()=>{
 const client=await mcpConnect('modern');try{
 const cases=[
 ['workspaces','GET','/api/v1/platform/workspaces?domain=D30','list_workspace_specimens',{domain:'D30'},listWorkspaceSpecimens],
 ['workspace-specimen','POST','/api/v1/platform/workspace-specimen','assemble_workspace_specimen',{version:1,id:'expression:interval',mode:'dark'},assembleWorkspaceSpecimen],
 ['workspace-board','POST','/api/v1/platform/workspace-board','assemble_workspace_board',{version:1,mode:'light',layout:'stack',items:['expression:interval','expression:matrix']},assembleWorkspaceBoard],
 ['workspace-board','POST','/api/v1/platform/workspace-board','assemble_workspace_board',{version:1,mode:'light',layout:'stack',items:['expression:interval','expression:interval']},assembleWorkspaceBoard]
 ];
 for(const [i,[cmd,method,path,tool,q,fn]] of cases.entries()){
  const core=fn(q);assert.equal(core.ok,i<3,JSON.stringify(core.errors));const viaRest=await rest(method,path,method==='POST'?{body:q}:{});const viaMcp=await client.callTool({name:tool,arguments:q});const cli=runPlatformCommand(cmd,q);
  assert.equal(viaRest.status,core.ok?200:400);assert.deepEqual(viaRest.json,JSON.parse(JSON.stringify(core)));assert.deepEqual(viaMcp.structuredContent,JSON.parse(JSON.stringify(core)));assert.deepEqual(cli,core);
 }
 }finally{await client.close();}
 const doc=buildOpenApi();assert.ok(doc.paths['/api/v1/platform/workspaces'].get);assert.ok(doc.paths['/api/v1/platform/workspace-specimen'].post);assert.ok(doc.paths['/api/v1/platform/workspace-board'].post);
});
