import {assembleWorkspaceSpecimen,assembleWorkspaceBoard} from '@winterholic/design-system-static-kit/service';
import {createWorkspaceResultCache} from './workspace-result-cache.mjs';

// One exact successful specimen per version/id/mode, regardless of preview,
// export or legacy specialist entry point. Boards have their own eviction budget.
export function createWorkspaceCompileCache({onCompile=()=>{},buildSpecimen=q=>assembleWorkspaceSpecimen(q,{retainForBoard:true}),buildBoard=assembleWorkspaceBoard,specimenBudget={maxEntries:64,maxBytes:24*1024*1024},boardBudget={maxEntries:12,maxBytes:8*1024*1024}}={}){
 const specimens=createWorkspaceResultCache(specimenBudget),boards=createWorkspaceResultCache(boardBudget);
 function cached(cache,key,build){
  const hit=cache.get(key);if(hit)return hit;
  onCompile();const result=build();if(result.ok)cache.set(key,result);return result;
 }
 function specimen(id,mode,version=1){
  return cached(specimens,JSON.stringify([version,id,mode]),()=>buildSpecimen({version,id,mode}));
 }
 function specialist(group,preset,mode){
  const result=specimen(group+':'+preset,mode,1);
  if(!result.ok)return result;
  const {meta,request,...value}=result.value;
  return {...result,value};
 }
 function board(mode,layout,items,version=1){
  return cached(boards,JSON.stringify([version,mode,layout,items]),()=>buildBoard({version,mode,layout,items},{resolveSpecimen:q=>specimen(q.id,q.mode,q.version)}));
 }
 return {specimen,specialist,board,stats:()=>({specimens:specimens.stats(),boards:boards.stats()})};
}
