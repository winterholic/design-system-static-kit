import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleNativeStudy} from '../src/service/index.mjs';
import {motionStudyFragment} from '../src/service/native-motion-study.mjs';
const fixtures=[{preset:'text-morph',target:'info.status-badge',content:{labels:['Draft','Ready for review']}},{preset:'transition-panel',target:'navigation.tabs',content:{panels:[{label:'Overview',body:'Review scope.'},{label:'Checks',body:'Check results.'}]}},{preset:'tilt-card',target:'card.feature',content:{label:'Feature overview',body:'Compare available settings.'}}];
for(const f of fixtures)for(const mode of ['light','dark'])test('registered motion '+f.preset+' '+mode,()=>{
 const q={version:1,preset:f.preset,mode,content:{...f.content,basis:'registered'}};
 const r=assembleNativeStudy(q);assert.equal(r.ok,true,JSON.stringify(r.errors));assert.deepEqual(assembleNativeStudy(r.value.envelope),r);
 assert.equal(r.value.nativeMotionStudy.registeredBasis,'purpose:'+f.target);
 assert.match(r.value.html,new RegExp('data-purpose="'+f.target+'"'));assert.equal(r.value.nativeStudy.productionPromotion,false);
 assert.equal(r.value.envelope.content.basis,'registered');assert.ok(!r.value.html.includes('data-native-motion='));
 const old=assembleNativeStudy({...q,content:f.content});assert.equal(old.ok,true);assert.ok(old.value.html.includes('data-native-motion='));
 assert.equal(motionStudyFragment(f.preset,q.content),null,'nested board does not accept standalone extension');
});
test('registered motion fails closed on unsupported basis, inputs and nested board',()=>{
 for(const q of [{preset:'text-scramble',content:{labels:['A','B'],basis:'registered'}},{preset:'text-morph',content:{labels:['A','B','C'],basis:'registered'}},{preset:'text-morph',content:{labels:['A','A'],basis:'registered'}},{preset:'native-board',content:{layout:'grid',items:[{preset:'text-morph',content:{labels:['A','B'],basis:'registered'}},{preset:'angle-slider'}]}},{preset:'transition-panel',content:{basis:'custom',panels:fixtures[0].content.panels}},{preset:'transition-panel',content:{basis:'registered',panels:[]}},{preset:'tilt-card',content:{...fixtures[1].content,basis:'registered',css:'body{}'}},{preset:'native-board',content:{layout:'grid',items:[{preset:'transition-panel',content:{...fixtures[0].content,basis:'registered'}},{preset:'angle-slider'}]}}])assert.equal(assembleNativeStudy({version:1,mode:'light',...q}).ok,false);
});

for(const mode of ['light','dark'])test('registered semantic transition escapes labels and retains real status role '+mode,()=>{
 const q={version:1,preset:'text-morph',mode,content:{basis:'registered',labels:['<Draft>','Ready & reviewed']}},r=assembleNativeStudy(q);
 assert.equal(r.ok,true,JSON.stringify(r.errors));assert.ok(r.value.html.includes('role="status"'));assert.ok(r.value.html.includes('&lt;Draft&gt;'));assert.ok(r.value.html.includes('Ready &amp; reviewed'));assert.ok(!r.value.html.includes('<Draft>'));assert.deepEqual(assembleNativeStudy(r.value.envelope),r);
});
