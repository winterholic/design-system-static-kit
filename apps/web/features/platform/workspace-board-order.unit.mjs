import test from 'node:test';
import assert from 'node:assert/strict';
import {moveBoardItem,readWorkspaceLibrary,workspaceLibraryHref,boardHref} from './workspace-library-state.mjs';
test('board adjacent moves preserve identities, do not mutate and replay exactly',()=>{
 const items=['timeline:project','trade:ledger','expression:waveform'];
 const s={q:'파형',group:'',domain:'',mode:'dark',layout:'stack',items,preview:'',version:2};
 assert.deepEqual(moveBoardItem(items,0,1),[items[1],items[0],items[2]]);
 assert.deepEqual(moveBoardItem(items,2,-1),[items[0],items[2],items[1]]);
 for(const [i,d] of [[0,-1],[2,1],[-1,1],[1,2],[.5,1]])assert.deepEqual(moveBoardItem(items,i,d),items);
 const next={...s,items:moveBoardItem(items,0,1)};
 assert.deepEqual(readWorkspaceLibrary(new URL(workspaceLibraryHref(next),'https://local.test').searchParams),next);
 assert.deepEqual(new URL(boardHref(next),'https://local.test').searchParams.getAll('item'),next.items);
 assert.deepEqual(items,['timeline:project','trade:ledger','expression:waveform']);
});
