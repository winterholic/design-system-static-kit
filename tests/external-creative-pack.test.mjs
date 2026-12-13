import test from 'node:test';import assert from 'node:assert/strict';
import {assembleExternalStudy,EXTERNAL_STUDY_PRESETS} from '../src/service/index.mjs';
import {CREATIVE_PRESETS,creativeStudy} from '../src/platform/external-study/creative.mjs';
test('creative pack: distinct approved-scope IDs, no arbitrary external input',()=>{assert.equal(new Set(EXTERNAL_STUDY_PRESETS).size,EXTERNAL_STUDY_PRESETS.length);assert.throws(()=>creativeStudy('unknown'));assert.equal(new Set(CREATIVE_PRESETS.map(p=>creativeStudy(p).css)).size,8);});
for(const preset of CREATIVE_PRESETS)for(const mode of ['light','dark'])test('creative Core candidate '+preset+' '+mode,()=>{
 const p={version:1,preset,mode},a=assembleExternalStudy(p);
 assert.equal(a.ok,true,JSON.stringify(a.errors));assert.deepEqual(a,assembleExternalStudy(p));assert.deepEqual(a,assembleExternalStudy(a.value.envelope));
 assert.ok(a.value.html.includes('data-ext-creative="'+preset+'"'));assert.ok(a.value.html.includes('data-purpose="card.kpi"'));
 assert.equal(a.value.externalStudy.provenance[0].id,'magic-ui-'+preset);
 assert.equal(a.value.externalStudy.provenance[0].files.length,1);
 assert.match(a.value.externalStudy.noticeText,/Copyright \(c\) Magic UI/);assert.ok(a.value.standalone.includes(a.value.externalStudy.noticeText.split('\n')[0]));
 assert.doesNotMatch(a.value.html,/<iframe|<script|<img/i);assert.doesNotMatch(creativeStudy(preset).css,/infinite|url\(/);
});
