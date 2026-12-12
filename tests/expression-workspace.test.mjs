import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {normalizeExpression,planExpression,editExpression} from '../src/platform/families/expression-model.mjs';
import {expressionPresetInput} from '../src/platform/families/expression-presets.mjs';
import {assembleExpressionWorkspace,EXPRESSION_PRESETS,compileBlueprint} from '../src/service/index.mjs';
test('authored runtime and source mirror are deterministic',()=>execFileSync(process.execPath,['scripts/generate-expression-runtime.mjs','--check']));
test('every preset compiles and replays exact output in both modes',()=>{
 assert.equal(EXPRESSION_PRESETS.length,8);
 for(const p of EXPRESSION_PRESETS)for(const mode of ['light','dark']){
  const r=assembleExpressionWorkspace({preset:p.id,mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.deepEqual(assembleExpressionWorkspace(JSON.parse(JSON.stringify(r.value.envelope))).value,r.value);assert.equal(compileBlueprint(r.value.baseBlueprint).ok,true);
 }
});
test('domain validation, null and zero, quantile and local operations',()=>{
 const interval=expressionPresetInput('interval');assert.equal(planExpression(interval)[2].value,null);
 assert.throws(()=>normalizeExpression({...interval,data:{...interval.data,rows:[{id:'x',label:'x',low:4,value:3,high:8}]}}));
 const p=planExpression(expressionPresetInput('boxplot'));assert.deepEqual([p[0].q1,p[0].value,p[0].q3],[17.5,21,25.5]);assert.equal(p[2].value,null);
 const m=planExpression(expressionPresetInput('matrix'));assert.deepEqual(m[0].values,[-5,0,20]);assert.equal(m[1].values[0],null);
 const l=expressionPresetInput('layers');assert.throws(()=>editExpression(l,{kind:'toggle',id:'background'}));assert.throws(()=>editExpression(l,{kind:'lower',id:'panel'}));assert.equal(editExpression(l,{kind:'toggle',id:'panel'}).data.layers[1].visible,false);assert.equal(l.data.layers[1].visible,true);
 assert.equal(editExpression(expressionPresetInput('waveform'),{kind:'seek',position:40}).data.position,40);assert.throws(()=>editExpression(expressionPresetInput('waveform-empty'),{kind:'seek',position:1}));
 for(const q of [null,{preset:'unknown',mode:'light'},{preset:'layers',mode:'auto'},{preset:'layers',mode:'light',extra:true},{version:1,kind:'__proto__',mode:'light',input:l}])assert.equal(assembleExpressionWorkspace(q).errors[0].code,'BAD_REQUEST');
});
