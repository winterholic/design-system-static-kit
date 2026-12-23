import {getPlatformMaterial,listPlatformMaterials} from '@winterholic/design-system-static-kit/service';
import {catalogDetailView,layoutExport} from '../components/material-detail.mjs';
import {listAllMaterials} from './material-library.mjs';
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const only=(obj,keys)=>Object.keys(obj).every(k=>keys.includes(k));
const denied=reason=>({ok:false,reason});
export const MAX_LAYOUT_EDIT_BYTES=48*1024;
export const MAX_LAYOUT_FILLS=48;
const record=id=>{const r=getPlatformMaterial({id});return r.ok?r.value:null;};
const fits=(slot,id)=>slot.accepts.includes(id)||slot.accepts.includes('group:'+id.slice('purpose:'.length).split('.')[0]);

/** Registry-derived slot choices are trial options, not a compatibility verdict. */
export function layoutSlotChoices(id){
 const layout=record(id);
 if(layout?.kind!=='layout')return [];
 const purposes=listAllMaterials(listPlatformMaterials,'purpose-family');
 return layout.slots.map(slot=>({name:slot.name,label:slot.label??slot.name,min:slot.min,max:slot.max,
  options:purposes.filter(p=>fits(slot,p.id)).map(p=>({id:p.id,label:p.label}))}));
}

/** Selected-only uncached edit. Partial or failed drafts never produce files. */
export function editLayoutSpecimen(input){
 if(!plain(input)||!only(input,['schema','layout','density','mode','fills'])||input.schema!=='dsk-layout-specimen/1')return denied('레이아웃 견본 JSON 형식이 올바르지 않습니다.');
 if(typeof input.layout!=='string'||!input.layout.startsWith('layout:')||!['compact','comfortable','spacious'].includes(input.density)||!['light','dark'].includes(input.mode))return denied('등록 레이아웃·밀도·모드를 선택하세요.');
 const view=catalogDetailView(input.layout);
 if(!view||view.detail.kind!=='layout')return denied('등록되지 않은 레이아웃입니다.');
 const layout=record(input.layout);
 if(!layout||!Array.isArray(input.fills)||input.fills.length>MAX_LAYOUT_FILLS||input.fills.length===0)return denied('슬롯 항목 수가 올바르지 않습니다.');
 const fills=[];
 for(const [i,f] of input.fills.entries()){
  if(!plain(f)||!only(f,['slot','purpose','variant','props','content'])||typeof f.slot!=='string'||typeof f.purpose!=='string'||!f.purpose.startsWith('purpose:'))return denied('슬롯 '+(i+1)+' 형식이 올바르지 않습니다.');
  const slot=layout.slots.find(s=>s.name===f.slot);
  if(!slot||!fits(slot,f.purpose))return denied('슬롯 '+f.slot+'에서 허용하지 않는 목적 재료입니다: '+f.purpose);
  const family=record(f.purpose);
  if(family?.kind!=='purpose-family'||!family.example)return denied('등록 목적 재료의 예시를 찾지 못했습니다.');
  for(const k of ['variant','props','content'])if(Object.hasOwn(f,k)&&!plain(f[k]))return denied('슬롯 '+(i+1)+' '+k+'는 객체여야 합니다.');
  // Only an explicit new selection (slot + purpose) expands the registered example.
  // Never fill in missing keys of a user-authored object or silently repair it.
  const exampleOnly=!['variant','props','content'].some(k=>Object.hasOwn(f,k));
  fills.push(exampleOnly?{slot:f.slot,purpose:f.purpose,...Object.fromEntries(['variant','props','content'].filter(k=>family.example[k]!==undefined).map(k=>[k,structuredClone(family.example[k])]))}:structuredClone(f));
 }
 for(const slot of layout.slots){
  const count=fills.filter(f=>f.slot===slot.name).length;
  if(count<slot.min||count>slot.max)return denied(slot.name+' 슬롯은 '+slot.min+'~'+slot.max+'개를 허용합니다.');
 }
 const result=layoutExport(view,{density:input.density,mode:input.mode},fills);
 if(!result.ok)return denied(result.reason);
 return {ok:true,files:{...result.files,'manifest.json':JSON.stringify(result.manifest,null,2)+'\n'}};
}
