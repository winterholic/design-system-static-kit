import test from 'node:test';
import assert from 'node:assert/strict';
import {EXTERNAL_STUDY_PRESETS} from '../src/service/external-study.mjs';
import {NATIVE_STUDY_CATALOG,assembleNativeStudy} from '../src/service/native-study.mjs';
import {assembleComponents} from '../src/service/platform-components.mjs';
import {performanceTarget,performanceBaseRequest} from '../scripts/design-qa/performance-target.mjs';
import {performanceCases,repeatedSchedule} from '../scripts/design-qa/external-performance-plan.mjs';
const names=['native-control','native-motion','native-creative'];
const target=name=>performanceTarget(name,EXTERNAL_STUDY_PRESETS,NATIVE_STUDY_CATALOG);
test('native targets partition all single native materials; compositions stay out',()=>{
 const groups=names.map(target);
 assert.deepEqual(groups.map(g=>g.presets.length),[3,4,2]);
 assert.deepEqual(groups.flatMap(g=>g.presets).sort(),NATIVE_STUDY_CATALOG.filter(x=>x.kind==='material').map(x=>x.id).sort());
 assert.equal(groups.reduce((n,g)=>n+performanceCases(g.presets).length,0),96);
 assert.equal(groups.reduce((n,g)=>n+repeatedSchedule(performanceCases(g.presets)).length,0),288);
 assert.throws(()=>target('unknown'));assert.throws(()=>target('toString'));
 assert.throws(()=>performanceTarget('native-motion',[],[]));
});
test('external default keeps prior preset order and baseline request',()=>{
 const t=target('external');assert.deepEqual(t.presets,EXTERNAL_STUDY_PRESETS);assert.equal(t.native,false);
 assert.deepEqual(performanceBaseRequest('dark',t),{context:'dashboard',mode:'dark',density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:[{purpose:'purpose:card.kpi',visual:'family:quiet',id:'external-study-card',content:{label:'Review progress',value:'82%',caption:'Completed checks'}}]});
});
for(const name of names)for(const mode of ['light','dark'])test('actual Core base and native outputs: '+name+' '+mode,()=>{
 const t=target(name),base=assembleComponents(performanceBaseRequest(mode,t));assert.equal(base.ok,true,JSON.stringify(base.errors));
 for(const preset of t.presets){
  const q={version:1,preset,mode},r=assembleNativeStudy(q);assert.equal(r.ok,true,JSON.stringify(r.errors));
  assert.ok(r.value.html.includes(base.value.html),preset+' shared base markup');
  assert.equal(r.value.standalone,assembleNativeStudy(q).value.standalone);
  assert.equal(r.value.standalone,assembleNativeStudy(r.value.envelope).value.standalone);
  assert.equal(r.value.nativeStudy.productionPromotion,false);
 }
});
