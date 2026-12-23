import {WORKSPACE_SPECIMENS,WORKSPACE_DOMAINS} from '@winterholic/design-system-static-kit/service';
const groups=new Set(WORKSPACE_SPECIMENS.map(p=>p.group));
const ids=new Set(WORKSPACE_SPECIMENS.map(p=>p.id));
/** @param {URLSearchParams} q */
export function readWorkspaceLibrary(q){
 if([...q.keys()].some(k=>!['q','group','domain','mode','layout','item','preview','version'].includes(k))||['q','group','domain','mode','layout','preview','version'].some(k=>q.getAll(k).length>1))return null;
 const search=q.get('q')??'',group=q.get('group')??'',domain=q.get('domain')??'',mode=q.get('mode')??'light',layout=q.get('layout')??'columns',items=q.getAll('item'),preview=q.get('preview')??'',version=q.get('version')??'1';
 if(!['1','2'].includes(version)||search.length>80||group&&!groups.has(group)||domain&&!WORKSPACE_DOMAINS.some(d=>d.id===domain)||!['light','dark'].includes(mode)||!['columns','stack'].includes(layout)||items.length>3||items.some(id=>!ids.has(id))||new Set(items).size!==items.length||preview&&!ids.has(preview))return null;
 return {q:search,group,domain,mode,layout,items,preview,...(version==='2'?{version:2}:{})};
}
/** @param {{q:string,group:string,domain:string,mode:string,layout:string,items:string[],preview:string,version?:number}} s */
export function workspaceLibraryHref(s){
 const q=new URLSearchParams();for(const k of ['q','group','domain','mode','layout','preview'])if(s[k])q.set(k,s[k]);for(const id of s.items)q.append('item',id);if(s.version===2)q.set('version','2');return '/studio/library?'+q;
}
/** @param {{mode:string,layout:string,items:string[],version?:number}} s @param {'standalone'|'envelope'|'manifest'} [part] @param {boolean} [download] */
export function boardHref(s,part='standalone',download=false){
 const q=new URLSearchParams({mode:s.mode,layout:s.layout,part});for(const id of s.items)q.append('item',id);if(s.version===2)q.set('version','2');if(download)q.set('download','1');return '/platform/workspace-board?'+q;
}
/** @param {string} id @param {string} mode @param {'standalone'|'envelope'|'manifest'} [part] @param {boolean} [download] */
export function specimenHref(id,mode,part='standalone',download=false,version=1){return '/platform/workspace-specimen?'+new URLSearchParams({id,mode,part,...(download?{download:'1'}:{}),...(version===2?{version:'2'}:{})});}

/** Move one item to an adjacent position without mutating the validated URL order.
 * @param {string[]} items @param {number} index @param {number} delta */
export function moveBoardItem(items,index,delta){
 const result=[...items],target=index+delta;
 if(!Number.isInteger(index)||![-1,1].includes(delta)||index<0||index>=result.length||target<0||target>=result.length)return result;
 [result[index],result[target]]=[result[target],result[index]];
 return result;
}
