import test from 'node:test';
import assert from 'node:assert/strict';
import {auditCases,summarize} from '../scripts/design-qa/workspace-output-plan.mjs';
test('audit covers every registered specimen in both modes and board in both modes/layouts',()=>{
 const cases=auditCases([{id:'x:a'}],[{id:'b',items:['x:a','x:b']}]);
 assert.equal(cases.length,6);assert.equal(cases.flatMap(c=>c.widths).length,14);
 assert.throws(()=>auditCases([{id:'x:a'},{id:'x:a'}],[]));
});
test('missing or invalid evidence fails completeness, findings remain visible',()=>{
 const cases=auditCases([{id:'x:a'}],[]);
 const rows=cases.map(c=>({key:c.key,status:'rendered',replay:true,runtimeErrors:[],widths:c.widths.map(width=>({width,dom:{contentLength:2,overflow:3,unnamedControls:1},screenshot:'x.png',scan:{findings:[{severity:'error'}],scanned:{text:1}}}))}));
 const s=summarize(cases,rows);assert.equal(s.complete,true);assert.equal(s.layoutErrors,6);assert.equal(s.overflow,6);
 assert.equal(summarize(cases,rows.slice(0,1)).complete,false);
 rows[0].widths[0].screenshot=null;assert.equal(summarize(cases,rows).complete,false);
});

import {WORKSPACE_STUDY_CSS,SEAT_SHORT} from '../scripts/design-qa/workspace-output-study.mjs';
test('readability study scopes mobile layout and keeps explicit seat state distinctions',()=>{assert.match(WORKSPACE_STUDY_CSS,/\.kit-grid:has\(\.kit-ctl-card\)/);assert.deepEqual(SEAT_SHORT,{available:'가능',reserved:'예약',unavailable:'불가'});assert.doesNotMatch(WORKSPACE_STUDY_CSS,/display:none|font-size:/);});

import {WORKSPACE_STUDY_2_CSS} from '../scripts/design-qa/workspace-output-study.mjs';
test('numbered timeline key and structured ledger notes retain prior study rules',()=>{assert.ok(WORKSPACE_STUDY_2_CSS.startsWith(WORKSPACE_STUDY_CSS));assert.match(WORKSPACE_STUDY_2_CSS,/timeline-study-key/);assert.match(WORKSPACE_STUDY_2_CSS,/ledger-study-note/);assert.doesNotMatch(WORKSPACE_STUDY_2_CSS,/display:none/);});
