import test from 'node:test';
import assert from 'node:assert/strict';
import {responsiveQualityCSS} from '../src/platform/responsive-quality.mjs';
import {SPACE} from '../src/spacing.mjs';

test('landing corrections are emitted only for rendered leads and featured plans',()=>{
  const landing={pageType:'landing',shell:'topbar'};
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
  const css=responsiveQualityCSS({pageType:'listing',shell:'dock'},html);
  assert.match(css,/max\(12px,var\(--kit-t-caption\)\)/);
  assert.match(css,/max\(16px,var\(--kit-t-sub\)\)/);
  assert.doesNotMatch(responsiveQualityCSS({pageType:'listing',shell:'dock'},'<main></main>'),/kit-list/);
  assert.equal(responsiveQualityCSS({pageType:'listing',shell:'topbar'},html),'');
});
