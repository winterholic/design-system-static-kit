import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleNativeStudy} from '../src/service/index.mjs';
import {controlStudyFragment} from '../src/service/native-control-study.mjs';
const cases=[['cascade-select','form.grouped-select',{groups:[{id:'a',label:'A',options:[{id:'one',label:'One'}]},{id:'b',label:'B',options:[]}],group:'a',option:'one'}],['inline-edit','form.settings',{value:'Review label'}],['angle-slider','form.slider',{value:359}]];
for(const [preset,target,content] of cases)for(const mode of ['light','dark'])test('registered control '+preset+' '+mode,()=>{
 const q={version:1,preset,mode,content:{...content,basis:'registered'}},r=assembleNativeStudy(q);assert.equal(r.ok,true,JSON.stringify(r.errors));assert.deepEqual(assembleNativeStudy(r.value.envelope),r);assert.equal(r.value.nativeControlStudy.registeredBasis,'purpose:'+target);assert.equal(r.value.nativeStudy.productionPromotion,false);assert.ok(r.value.html.includes('data-purpose="'+target+'"'));assert.ok(!r.value.html.includes('data-native-control='));
 assert.equal(controlStudyFragment(preset,q.content),null);assert.equal(assembleNativeStudy({...q,content:{...content,basis:'invalid'}}).ok,false);assert.ok(assembleNativeStudy({...q,content}).value.html.includes('data-native-control='));
});
test('registered cascade supports empty and all-disabled groups, rejects invalid selected option',()=>{
 const q={version:1,preset:'cascade-select',mode:'light',content:{basis:'registered',groups:[{id:'a',label:'A',options:[]}],group:'a',option:''}};assert.equal(assembleNativeStudy(q).ok,true);assert.equal(assembleNativeStudy({...q,content:{...q.content,option:'missing'}}).ok,false);
});
