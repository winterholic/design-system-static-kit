// Curated page compositions. No additional material IDs or runtime injection.
// Every preview/export goes through the existing public assembleDesign request.
/** @type {ReadonlyArray<{id:string,label:string,description:string,materials:string[]}>} */
export const WORKSPACE_SCENARIOS=Object.freeze([
 {id:'ide',label:'개발 작업대',description:'파일 탐색기와 변경 비교, 기록된 진단을 한 화면에서 검토합니다.',materials:['table.tree','table.diff','table.log-viewer']},
 {id:'api',label:'API 관측 작업대',description:'마스킹된 요청 정보, 응답 상태와 실제 입력된 이벤트를 함께 검토합니다.',materials:['table.inspector','table.log-viewer']}
]);
const p=(name,id,slot,content)=>({purpose:'purpose:'+name,id,slot,content});
/** @param {string} id @param {'light'|'dark'} mode @returns {import('./types').AssembleRequest|null} */
export function workspaceRequest(id,mode='light'){
 if(!['light','dark'].includes(mode))return null;
 const common={purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,mode};
 if(id==='ide')return {...common,content:{title:'재고 서비스 변경 검토',description:'합성 파일 스냅샷 · 읽기 전용 비교 · 기록된 진단',kpis:[{label:'파일',value:'2',unit:'개'},{label:'변경 파일',value:'1',unit:'개'},{label:'오류',value:'1',unit:'건'},{label:'진단',value:'2',unit:'건'}]},components:[
 p('table.tree','workspace-files','insights',{title:'저장소 파일',items:[{id:'src',label:'src'},{id:'service',parent:'src',label:'services/inventory'},{id:'reconcile',parent:'service',label:'reconcile.mjs'},{id:'test',label:'inventory.test.mjs'}]}),
 p('table.diff','workspace-diff','insights',{title:'services/inventory/reconcile.mjs',beforeLabel:'기준',afterLabel:'변경',before:'const retry = 2;\nreturn reconcile(retry);',after:'const retry = 3;\nreturn reconcile(retry);'}),
 p('table.log-viewer','workspace-logs','detail',{title:'기록된 진단',rows:[{id:'l1',time:'10:42:01',level:'ERROR',message:'UPSTREAM_TIMEOUT'},{id:'l2',time:'10:42:02',level:'INFO',message:'재시도 예약'}]})
 ]};
 if(id==='api')return {...common,content:{title:'API 요청 추적',description:'합성 요청 스냅샷 · 실제 HTTP 전송 없음',kpis:[{label:'결과',value:'시간 초과'},{label:'HTTP 상태',value:'없음'},{label:'경과 시간',value:'3000',unit:'ms'},{label:'이벤트',value:'3',unit:'건'}]},components:[
 p('table.inspector','workspace-request','insights',{title:'요청 정보',items:[{key:'메서드',value:'POST'},{key:'경로',value:'/v1/inventory/{warehouseId}/reconciliation'},{key:'Authorization',value:'[redacted]'}]}),
 p('table.inspector','workspace-response','insights',{title:'응답 정보',items:[{key:'결과',value:'시간 초과'},{key:'HTTP 상태',value:'없음'},{key:'경과 시간',value:'3000 ms'}]}),
 p('table.log-viewer','workspace-events','detail',{title:'관측 이벤트',rows:[{id:'e1',time:'+0 ms',level:'INFO',message:'요청 시작'},{id:'e2',time:'+500 ms',level:'WARN',message:'재시도 예약'},{id:'e3',time:'+3000 ms',level:'ERROR',message:'응답 시간 초과'}]})
 ]};
 return null;
}
/** @param {URLSearchParams} q */
export function readWorkspaceSelection(q){
 const id=q.get('scenario')??'ide', mode=q.get('mode')??'light',device=q.get('device')??'1280';
 if(!WORKSPACE_SCENARIOS.some(x=>x.id===id)||!['light','dark'].includes(mode)||!['390','1280'].includes(device)||['scenario','mode','device'].some(k=>q.getAll(k).length>1))return null;
 return {id,mode:mode==='dark'?'dark':'light',device:device==='390'?390:1280};
}
/** @param {{id:string,mode:string,device:number}} selection */
export function workspaceHref(selection){
 return '/studio/workspaces?'+new URLSearchParams({scenario:selection.id,mode:selection.mode,...(selection.device===390?{device:'390'}:{})});
}
