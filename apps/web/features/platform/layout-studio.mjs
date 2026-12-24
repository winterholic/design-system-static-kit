import {catalogDetailRows,catalogDetailView,exportCatalogDetail} from '../components/material-detail.mjs';

export const layoutChoices=()=>catalogDetailRows().filter(row=>row.kind==='layout');
/** @param {URLSearchParams} query */
export function layoutStudioSelection(query){
 const keys=['layout','density','mode','device'];
 if([...query.keys()].some(k=>!keys.includes(k))||keys.some(k=>query.getAll(k).length>1))return null;
 const id=query.get('layout')??'layout:dashboard-grid';
 if(!layoutChoices().some(row=>row.type===id))return null;
 const view=catalogDetailView(id);
 if(!view)return null;
 const density=query.get('density')??view.playground.defaults.density;
 const mode=query.get('mode')??'light',device=query.get('device')??'1280';
 if(!['compact','comfortable','spacious'].includes(density)||!['light','dark'].includes(mode)||!['320','390','768','1280'].includes(device))return null;
 return {id,density,mode,device:Number(device)};
}
/** @param {{id:string,density?:string,mode:string,device:number}} selection */
export function layoutStudioHref(selection){
 const {id,density,mode,device}=selection;
 return '/studio/layouts?'+new URLSearchParams({layout:id,...(density?{density}:{}),mode,device:String(device)});
}
/** @param {NonNullable<ReturnType<typeof layoutStudioSelection>>} selection @returns {{ok:false,reason:string}|{ok:true,files:Record<string,string>,manifest:unknown,previewHtml:string,renderUrl:string,exportUrl:string}} */
export function layoutStudioResult(selection){
 const view=catalogDetailView(selection.id);
 if(!view||view.detail.kind!=='layout')return {ok:false,reason:'등록되지 않은 레이아웃입니다.'};
 const axes={density:selection.density,mode:selection.mode};
 const result=exportCatalogDetail(view,axes);
 if(!result.ok)return {ok:false,reason:result.reason};
 const base='/components/'+encodeURIComponent(selection.id);
 return {ok:true,files:result.files,manifest:result.manifest,previewHtml:result.previewHtml,
  renderUrl:base+'/render?'+new URLSearchParams(axes),
  exportUrl:base+'/export?'+new URLSearchParams({selection:JSON.stringify(axes)})};
}
