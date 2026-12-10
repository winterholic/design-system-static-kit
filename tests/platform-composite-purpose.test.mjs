import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign,compileBlueprint} from '../src/service/index.mjs';
import {compositeCases} from './fixtures/composite-purpose.mjs';

const include=['blueprint','standalone','css'];
const walk=(n,out=[])=>{out.push(n);for(const c of n.children??[])walk(c,out);return out;};
for(const {id,request,text,chart} of compositeCases())test('composite page: '+id,()=>{
  const result=assembleDesign(request,{include});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const value=result.value.candidates[0].value,bp=value.blueprint;
  const nodes=walk(bp.tree);
  for(const component of request.components){
    const index=bp.materials.purposes.findIndex(p=>p.uid===component.id);
    assert.ok(index>=0,component.id+' material');
    const p=bp.materials.purposes[index];
    assert.equal(p.id,component.purpose);
    assert.deepEqual(p.content,component.content);
    assert.equal(p.placement,component.slot.startsWith('shell-')?component.slot:undefined);
    assert.equal(nodes.filter(n=>n.type==='metric'&&n.label==='platform-purpose-'+index).length,p.placement?0:1);
    const purpose=component.purpose.slice(8);
    assert.equal([...value.standalone.matchAll(/<div\b[^<>]*\bdata-purpose="([^"]+)"[^<>]*>/g)].filter(m=>m[1]===purpose).length,1,purpose+' actual element');
  }
  for(const label of text)assert.ok(value.standalone.includes(label),label);
  if(chart)assert.match(value.standalone,/data-kind="line"/);
  const replay=compileBlueprint(structuredClone(bp),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,value.standalone);
  assert.equal(replay.value.css,value.css);
  assert.equal(assembleDesign(structuredClone(request),{include}).value.candidates[0].value.standalone,value.standalone);
  const primary=request.components.find(c=>c.slot.startsWith('shell-'));
  const conflict=assembleDesign({...request,components:[...request.components,{...primary,id:'duplicate-shell'}]},{include});
  assert.equal(conflict.ok,false,'competing shell must be rejected');
  assert.ok(conflict.errors.length>0);
});

test('repeated automatic KPI instances get distinct deterministic IDs without rewriting caller Blueprint',()=>{
  const request={purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,content:{kpis:[{label:'첫 지표',value:'1'},{label:'두 번째 지표',value:'2'},{label:'세 번째 지표',value:'3'}]}};
  const r=assembleDesign(request,{include});
  assert.equal(r.ok,true,JSON.stringify(r.errors));
  const v=r.value.candidates[0].value;
  const ids=[...v.standalone.matchAll(/<div\b[^<>]*\bdata-purpose="card\.kpi"[^<>]*>/g)].map(m=>m[0].match(/\bid="([^"]+)"/)?.[1]);
  assert.equal(ids.length,3);
  assert.equal(new Set(ids).size,3);
  assert.ok(ids.every(Boolean));
  const before=JSON.stringify(v.blueprint);
  const replay=compileBlueprint(v.blueprint,{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,v.standalone);
  assert.equal(JSON.stringify(v.blueprint),before);
  const duplicate=structuredClone(v.blueprint);
  duplicate.materials.purposes[0].uid='same-card';duplicate.materials.purposes[1].uid='same-card';
  assert.equal(compileBlueprint(duplicate).ok,false);
});
