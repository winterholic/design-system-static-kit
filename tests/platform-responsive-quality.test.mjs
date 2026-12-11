import test from 'node:test';
import assert from 'node:assert/strict';
import {responsiveQualityCSS} from '../src/platform/responsive-quality.mjs';
import {SPACE} from '../src/spacing.mjs';

test('landing corrections are emitted only for rendered leads and featured plans',()=>{
  const landing={pageType:'landing',shell:'topbar',materials:{renderRevision:'responsive-1'}};
  assert.equal(responsiveQualityCSS(landing,'<main></main>'),'');
  const css=responsiveQualityCSS(landing,'<div class="kit-hero-copy"></div><article class="kit-plan" data-featured="yes"></article>');
  assert.match(css,/max-width:359px/);
  assert.match(css,/min\(var\(--kit-t-lead\),18px\)/);
  assert.match(css,/padding-block:var\(--kit-sp-section-l\)/);
  assert.doesNotMatch(css,/\* 1\.5/);
  for(const scale of Object.values(SPACE)){assert.equal(scale.sectionL%4,0);assert.ok(scale.sectionL>scale.insetL);}
  assert.equal(responsiveQualityCSS({pageType:'dashboard',shell:'sidebar'},'<article class="kit-plan" data-featured="yes"></article>'),'');
});

test('dock label and list title use role floors without altering non-dock pages',()=>{
  const html='<section class="kit-list"></section>';
  const css=responsiveQualityCSS({pageType:'listing',shell:'dock',materials:{renderRevision:'responsive-1'}},html);
  assert.match(css,/max\(12px,var\(--kit-t-caption\)\)/);
  assert.match(css,/max\(16px,var\(--kit-t-sub\)\)/);
  assert.doesNotMatch(responsiveQualityCSS({pageType:'listing',shell:'dock',materials:{renderRevision:'responsive-1'}},'<main></main>'),/kit-list/);
  assert.equal(responsiveQualityCSS({pageType:'listing',shell:'topbar'},html),'');
});

import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';

test('responsive revision is explicit, persisted and exactly replayable; omission retains old output',()=>{
  const request={purpose:'saas-landing',candidates:1,content:{features:[{title:'A',body:'a'},{title:'B',body:'b'}]}};
  const include=['html','css','standalone','blueprint','manifest'];
  const legacy=assembleDesign(request,{include});
  assert.equal(legacy.ok,true,JSON.stringify(legacy.errors));
  const original=legacy.value.candidates[0].value;
  assert.equal(original.blueprint.materials.renderRevision,undefined);
  assert.equal(responsiveQualityCSS(original.blueprint,original.html),'');
  const revised=assembleDesign({...request,renderRevision:'responsive-1'},{include});
  assert.equal(revised.ok,true,JSON.stringify(revised.errors));
  const v=revised.value.candidates[0].value;
  assert.equal(v.blueprint.materials.renderRevision,'responsive-1');
  assert.notEqual(v.css,original.css);
  assert.equal(v.html,original.html);
  const replay=compileBlueprint(v.blueprint,{include:['html','css','manifest']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,v.standalone);
  assert.equal(replay.value.css,v.css);
  assert.equal(assembleDesign(request,{include}).value.candidates[0].value.standalone,original.standalone);
  assert.equal(assembleDesign({...request,renderRevision:'unregistered'}).ok,false);
  const bad=structuredClone(v.blueprint);bad.materials.renderRevision='unregistered';
  assert.equal(compileBlueprint(bad).ok,false);
});


test('narrow conversation correction is opt-in and only emitted for rendered chat',()=>{
  const chat='<ol class="kit-chat-log"><li data-from="me"><span class="kit-avatar">나</span><div><p class="kit-chat-meta">나</p><p class="kit-bubble">긴 대화</p></div></li></ol>';
  const revised={pageType:'community',shell:'sidebar',materials:{renderRevision:'responsive-1'}};
  assert.equal(responsiveQualityCSS({pageType:'community',shell:'sidebar'},chat),'');
  assert.equal(responsiveQualityCSS(revised,'<main>대화 없음</main>'),'');
  const css=responsiveQualityCSS(revised,chat);
  assert.match(css,/max-width:359px/);
  assert.match(css,/grid-row:2;grid-column:1\/-1/);
  assert.match(css,/padding-inline:var\(--kit-sp-item\)/);
  assert.match(css,/li\[data-from=me\]>.kit-avatar\{grid-column:2\}/);
  assert.doesNotMatch(css,/display:none/);
});
