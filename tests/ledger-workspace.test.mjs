import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {normalizeLedger,planLedger} from '../src/platform/families/ledger-model.mjs';
import {assembleLedger,replayLedger} from '../src/platform/families/ledger-adapter.mjs';
import {compileBlueprint} from '../src/service/index.mjs';
import {ledgerFixture as f,emptyLedger} from './fixtures/ledger-fixtures.mjs';
test('journal imbalance, posted totals and unmatched bank records are independent',()=>{
 const p=planLedger(f);assert.deepEqual(p.totals,{debit:114000,credit:114000,unbalanced:1,unresolved:3});
 assert.equal(p.entries.find(e=>e.id==='adjustment').difference,1);
 assert.deepEqual(p.reconciliation.map(r=>[r.status,r.difference]),[['matched',0],['mismatch',-1],['ledger-only',null],['statement-only',null]]);
 assert.equal(p.reconciliation.find(r=>r.status==='ledger-only').statementAmount,null);
 assert.equal(p.reconciliation.find(r=>r.status==='statement-only').ledgerAmount,null);
 assert.throws(()=>normalizeLedger({...f,matches:[...f.matches,f.matches[0]]}),/Duplicate/);
 assert.throws(()=>normalizeLedger({...f,matches:[{lineId:'draft-bank',statementId:'bank-a'}]}),/reference/);
 assert.throws(()=>normalizeLedger({...f,matches:[{lineId:'sale-income',statementId:'bank-a'}]}),/reference/);
 assert.throws(()=>normalizeLedger({...f,statement:[{...f.statement[0],amount:1.1}],matches:[]}),/statement/);
 assert.equal(planLedger(emptyLedger).totals.unresolved,0);
});
test('real Core and enhanced replay in both modes; runtime drift guarded',()=>{
 for(const x of [f,emptyLedger])for(const mode of ['light','dark']){
  const r=assembleLedger(x,{mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.equal(compileBlueprint(r.value.baseBlueprint,{include:['html']}).ok,true);assert.deepEqual(replayLedger(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);
 }
 const c=spawnSync(process.execPath,['scripts/generate-ledger-runtime.mjs','--check'],{encoding:'utf8'});assert.equal(c.status,0,c.stderr);
});
