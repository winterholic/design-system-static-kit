import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleSpatial,SPATIAL_PRESETS} from '../src/service/index.mjs';
import {normalizeSpatial,spatialPageRequest,toggleSpatialSelection} from '../src/platform/families/spatial-model.mjs';
import {facilityLayout as f} from '../src/platform/families/spatial-presets.mjs';
test('facility statuses stay distinct from seats and preserve unknown sensor positions',()=>{
 const request=spatialPageRequest(f);assert.deepEqual(request.content.kpis.map(k=>[k.label,k.value]),[['설비','5'],['정상','1'],['좌표 없음','1'],['장애','1']]);
 assert.deepEqual(toggleSpatialSelection(f,['press'],'pump'),['pump']);
 assert.throws(()=>normalizeSpatial({...f,points:f.points.map(p=>p.id==='pump'?{...p,status:'reserved'}:p)}),/Invalid spatial point/);
});
test('spatial service versioned replay and strict requests',()=>{
 for(const preset of SPATIAL_PRESETS)for(const mode of ['light','dark']){
  const r=assembleSpatial({preset:preset.id,mode});assert.equal(r.ok,true,JSON.stringify(r.errors));assert.deepEqual(assembleSpatial(r.value.envelope).value,r.value);
 }
 for(const q of [null,{preset:'bad',mode:'light'},{preset:'seat',mode:'dark',extra:true},{version:1,mode:'dark',input:{}}])assert.equal(assembleSpatial(q).errors[0].code,'BAD_REQUEST');
});
