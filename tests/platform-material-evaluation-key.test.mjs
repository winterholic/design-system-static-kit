import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlatform} from '../src/platform/examples/minimal.mjs';
import {evaluateMaterials} from '../src/platform/render.mjs';

const axes={shell:'sidebar',width:'wide',density:'comfortable',mode:'light',scale:'normal',backdrop:'plain',ornament:'none',footer:'none',icon:'line'};
const selection={styleContext:null,palette:'palette:forest-green',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:work-insight',families:{}};
const context='dashboard';
function instrument(){
 const env=createPlatform();
 const evaluate=env.graph.evaluate;
 let calls=0;
 env.graph.evaluate=(...args)=>{calls++;return evaluate(...args);};
 return {env,calls:()=>calls};
}
test('relation cache ignores content and irrelevant fields, but preserves actual graph inputs',()=>{
 const {env,calls}=instrument();
 const a=evaluateMaterials(env,{context,axes,selection});
 assert.equal(typeof a.ok,'boolean');
 assert.equal(calls(),1);
 const b=evaluateMaterials(env,{context,axes:{...axes,tree:[{content:'new private draft'}],title:'another title'},selection:{...selection,unrelated:'not a relation input'}});
 assert.deepEqual(b,a);
 assert.equal(calls(),1);
 b.violations.push({code:'MUTATED'});
 assert.deepEqual(evaluateMaterials(env,{context,axes,selection}),a);
 for(const q of [
  {context,axes:{...axes,mode:'dark'},selection},
  {context,axes:{...axes,density:'compact'},selection},
  {context,axes,selection:{...selection,palette:'palette:acid-green'}},
  {context,axes,selection,styleIds:['surface:flat']},
  {context:'landing',axes,selection}
 ]) {
  const expected=evaluateMaterials(createPlatform(),q);
  const before=calls();
  assert.deepEqual(evaluateMaterials(env,q),expected);
  assert.equal(calls(),before+1);
 }
});
test('equivalent purpose and base relation groups are evaluated once without changing result',()=>{
 const {env,calls}=instrument();
 // Find an actual registered purpose with a single base and a fitting family.
 const purpose=env.registry.list('purpose-family').find(p=>p.bases.length===1&&Object.values(p.visual).some(v=>v.allowed));
 assert.ok(purpose);
 const base=purpose.bases[0],family=Object.keys(purpose.visual).find(id=>purpose.visual[id].allowed);
 const q={context,axes,selection:{...selection,families:{[base]:family,[purpose.id]:family}}};
 const result=evaluateMaterials(env,q);
 assert.equal(calls(),1);
 const single=evaluateMaterials(env,{...q,selection:{...selection,families:{[base]:family}}});
 assert.deepEqual(result,single);
});
