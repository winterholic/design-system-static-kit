import {assembleLayoutSpecimen,getPlatformMaterial} from '@winterholic/design-system-static-kit/service';
import {standalone} from '../components/material-detail.mjs';

const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const allowed=(obj,keys)=>Object.keys(obj).every(k=>keys.includes(k));
const error=(code,path,message)=>({ok:false,errors:[{code,path,message}]});
const pretty=v=>JSON.stringify(v,null,2)+'\n';
export const MAX_LAYOUT_COMPOSITION_BYTES=48*1024;
export const MAX_LAYOUT_FILLS=48;

/** Layout specimen replay, not a full-page Blueprint. No user-derived cache. */
export function composeLayout(input){
 if(!plain(input)||!allowed(input,['schema','layout','mode','density','fills'])||input.schema!=='dsk-layout-specimen/1'||typeof input.layout!=='string'||!input.layout.startsWith('layout:')||!['light','dark'].includes(input.mode)||!['compact','comfortable','spacious'].includes(input.density))
  return error('BAD_REQUEST','$','등록 레이아웃·밀도·모드와 견본 스키마가 필요합니다.');
 if(!Array.isArray(input.fills)||input.fills.length>MAX_LAYOUT_FILLS||input.fills.some(f=>!plain(f)||!allowed(f,['slot','purpose','variant','props','content'])||typeof f.slot!=='string'||typeof f.purpose!=='string'||!f.purpose.startsWith('purpose:')||['variant','props','content'].some(k=>f[k]!==undefined&&!plain(f[k]))))
  return error('BAD_REQUEST','$.fills','등록 목적 재료의 슬롯·변형·속성·콘텐츠 배열이 필요합니다.');
 const detail=getPlatformMaterial({id:input.layout});
 if(!detail.ok)return detail;
 const layout=detail.value;
 if(layout.kind!=='layout')return error('BAD_REQUEST','$.layout','레이아웃 재료를 선택하세요.');
 const core=assembleLayoutSpecimen(input.layout,{density:input.density,mode:input.mode,fills:input.fills});
 if(!core.ok)return core;
 const v=core.value;
 const blueprint={schema:input.schema,layout:input.layout,density:input.density,mode:input.mode,fills:v.fills};
 const files={'index.html':standalone({title:layout.label,mode:input.mode,css:v.css,html:v.html}),'tokens.css':v.css+'\n','tokens.json':pretty(v.tokens),'blueprint.json':pretty(blueprint),'manifest.json':pretty(v.manifest)};
 return {ok:true,value:{blueprint,files}};
}

/** UI candidate filter only. Core owns compatibility and count validation. */
export function candidatesForSlot(slot,families){
 return families.filter(f=>slot.accepts.includes(f.id)||slot.accepts.includes('group:'+f.group));
}
