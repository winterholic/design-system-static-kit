import {chartPresetMaterials} from '@winterholic/design-system-static-kit/service';
import {catalogDetailView,chartExport} from '../components/material-detail.mjs';
export const MAX_CHART_EDIT_BYTES=48*1024;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
/** @typedef {{id:string,label:string,kind:string,domain:string}} ChartChoice */
/** @typedef {{ok:false,reason:string}|{ok:true,files:Record<string,string>}} ChartSpecimenResult */
/** @param {string} reason @returns {{ok:false,reason:string}} */
const deny=reason=>({ok:false,reason});
/** @returns {ChartChoice[]} */
export const chartChoices=()=>chartPresetMaterials.map(m=>({id:m.id,label:m.label,kind:m.ext.chartKind,domain:m.ext.domain}));
/** @param {URLSearchParams} query @returns {ChartChoice|null} */
export function chartSelection(query){
 if([...query.keys()].some(k=>k!=='preset')||query.getAll('preset').length>1)return null;
 const id=query.get('preset')??'chart-preset:erp-quarterly-revenue';
 return chartChoices().find(c=>c.id===id)??null;
}
/** @returns {ChartSpecimenResult} */
export function editChartSpecimen(input){
 if(!plain(input)||Object.keys(input).sort().join('|')!=='data|density|preset|schema'||input.schema!=='dsk-chart-preset/1'||typeof input.preset!=='string'||!plain(input.data)||!['compact','comfortable','spacious'].includes(input.density))return deny('올바른 차트 견본 JSON을 입력하세요.');
 const view=catalogDetailView(input.preset);
 if(!view||view.detail.kind!=='chart-preset')return deny('등록되지 않은 차트 프리셋입니다.');
 // A complete registered chart node is required; its immutable type and kind
 // cannot be changed to another renderer through the specimen editor.
 if(input.data.type!=='chart'||input.data.kind!==view.example.kind||input.data.density!==undefined&&input.data.density!==input.density)return deny('차트 종류와 밀도가 견본 계약과 일치하지 않습니다.');
 if(typeof input.data.title!=='string'||typeof input.data.caption!=='string'||!Array.isArray(input.data.series))return deny('제목·설명·계열을 포함하는 전체 차트 데이터를 입력하세요.');
 const inputBytes=new TextEncoder().encode(JSON.stringify(input)).length;
 if(inputBytes>MAX_CHART_EDIT_BYTES)return deny('차트 견본이 48 KiB를 초과합니다.');
 const result=chartExport(view,{density:input.density},input.data);
 if(!result.ok||!result.files)return deny(result.reason??'차트 재료를 검증하지 못했습니다.');
 return {ok:true,files:result.files};
}
/** @returns {ChartSpecimenResult} */
export function defaultChartSpecimen(id){
 const view=catalogDetailView(id);
 if(!view||view.detail.kind!=='chart-preset')return deny('등록되지 않은 차트 프리셋입니다.');
 const density=view.example.density??view.playground.defaults.density;
 const input={schema:'dsk-chart-preset/1',preset:id,density,data:structuredClone(view.example)};
 return editChartSpecimen(input);
}
