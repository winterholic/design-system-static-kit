// Fixed synthetic requests using the public assembly contract only.
// Each scenario is a full page candidate, not a declaration of complete domain support.
export const DOMAIN_PAGE_SCENARIOS = [
 {id:'subscriptions',domain:'D01',label:'SaaS 구독 운영',task:'구독 상태·사용량·청구 검토',limit:'실제 결제, 계정 변경, 통합 관리는 수행하지 않습니다.',purpose:'work-dashboard',domainContext:'admin',pattern:'dashboard-grid',
  normal:{name:'Orbit Cloud',title:'구독 및 사용량',description:'12월 계약과 사용량을 검토합니다.',kpis:[{label:'활성 구독',value:'128'},{label:'월 반복 매출',value:'₩12,800,000'},{label:'갱신 예정',value:'9'}],table:{title:'계정별 계약 상태',columns:['계정','요금제','사용량','청구 상태'],rows:[['스튜디오 A','Team','72%','완료'],['리서치 B','Pro','48%','갱신 예정'],['랩 C','Team','91%','완료']]}},
  edge:{name:'Orbit Cloud',title:'갱신 및 사용량 예외',description:'측정되지 않은 값은 0으로 간주하지 않습니다.',kpis:[{label:'갱신 예정',value:'9'},{label:'청구 실패',value:'2'},{label:'사용량 미확인',value:'1'}],table:{title:'확인 필요한 계정',columns:['계정','요금제','사용량','청구 상태'],rows:[['스튜디오 A','Team','100%','청구 실패'],['리서치 B','Pro','미확인','측정 대기'],['랩 C','Team','91%','갱신 보류']]}}},
 {id:'crm',domain:'D03',label:'CRM 영업 현황',task:'영업 기회 단계와 다음 조치 검토',limit:'고객 360 상세, 실제 영업 활동 및 파이프라인 편집은 범위 밖입니다.',purpose:'work-dashboard',domainContext:'crm',pattern:'dashboard-grid',
  normal:{name:'Field CRM',title:'영업 파이프라인',description:'합성 영업 기회의 단계별 진행 상태를 검토합니다.',kpis:[{label:'진행 기회',value:'18'},{label:'제안 단계',value:'6'},{label:'예상 계약',value:'₩24,000,000'}],table:{title:'진행 중인 영업 기회',columns:['고객','단계','예상 금액','다음 조치'],rows:[['North Lab','제안','₩8,000,000','견적 검토'],['Morrow Studio','협상','₩12,000,000','회의'],['Field Works','발굴','₩4,000,000','요구 확인']]}},
  edge:{name:'Field CRM',title:'영업 기회 예외 검토',description:'금액 미확정과 보류를 정상 계약으로 집계하지 않습니다.',kpis:[{label:'보류',value:'2'},{label:'금액 미확정',value:'1'},{label:'후속 일정 누락',value:'1'}],table:{title:'조치가 필요한 영업 기회',columns:['고객','단계','예상 금액','다음 조치'],rows:[['North Lab','보류','미확정','요구 재확인'],['Morrow Studio','협상','₩12,000,000','일정 미정'],['Field Works','보류','₩4,000,000','담당자 확인']]}}},
 {id:'newsroom',domain:'D31',label:'뉴스·출판 편집',task:'긴 기사 본문과 관련 기사 탐색',limit:'실제 뉴스, CMS 발행, 아카이브 검색, 이미지 자산 관리가 아닙니다.',purpose:'editorial-docs',domainContext:'editorial',pattern:'editorial-article',
  normal:{name:'Field Journal',title:'도시의 작은 작업 공간',lead:'현장 기록을 바탕으로 구성한 합성 편집 견본입니다.',sections:[{title:'공간의 변화',body:'작은 작업 공간은 이용자의 목적에 따라 다양한 형태로 구성됩니다. 조용한 독서 공간과 협업 공간을 구분하는 방식도 달라집니다.'},{title:'기록과 관찰',body:'공간의 이용 방식과 이동 경로를 정리하고 다음 편집 과정의 기준을 마련합니다.'}],articles:[{title:'작업실을 기록하는 방법',excerpt:'현장의 기록과 관찰을 정리합니다.'},{title:'도시를 읽는 시선',excerpt:'공간과 사람의 관계를 살펴봅니다.'}]},
  edge:{name:'Field Journal',title:'긴 제목에서도 읽기 흐름을 유지하는 도시 작업 공간의 변화와 편집 기록에 대한 합성 기사',lead:'대표 이미지가 제공되지 않은 기사이며, 내용은 모두 합성입니다.',sections:[{title:'이미지 없이 읽는 본문',body:'제공되지 않은 이미지를 실제 자료로 설명하지 않습니다. 제목과 본문 위계만으로 핵심 내용을 전달하는 편집 구성을 검토합니다.'},{title:'추가 확인 사항',body:'자료가 추가되기 전까지 이미지와 출처를 추정하지 않습니다.'}],articles:[{title:'대표 이미지가 없는 관련 기사',excerpt:'텍스트로만 내용을 안내합니다.'},{title:'긴 제목과 작은 화면에서 관련 기사 정보가 줄바꿈되는 경우',excerpt:'제목 길이에 따라 읽기 흐름을 확인합니다.'}]}}
];
/** @param {URLSearchParams} query */
export function domainPageSelection(query){
 const keys=['scenario','case','mode','device'];
 if([...query.keys()].some(k=>!keys.includes(k))||keys.some(k=>query.getAll(k).length>1))return null;
 const scenario=DOMAIN_PAGE_SCENARIOS.find(s=>s.id===(query.get('scenario')??'subscriptions'));
 const state=query.get('case')??'normal', mode=query.get('mode')??'light',device=query.get('device')??'1280';
 if(!scenario||!['normal','edge'].includes(state)||!['light','dark'].includes(mode)||!['1280','390'].includes(device))return null;
 return {scenario,state:/** @type {'normal'|'edge'} */(state),mode:/** @type {'light'|'dark'} */(mode),device:Number(device)};
}
/** @param {NonNullable<ReturnType<typeof domainPageSelection>>} selection */
export function domainPageRequest(selection){
 const {scenario,state,mode}=selection;
 return {purpose:scenario.purpose,domainContext:scenario.domainContext,pattern:scenario.pattern,mode,candidates:1,content:structuredClone(scenario[state])};
}
/** @param {{scenario:{id:string},state:string,mode:string,device:number}} s */
export function domainPageHref(s){
 return '/studio/domain-pages?'+new URLSearchParams({scenario:s.scenario.id,case:s.state,mode:s.mode,device:String(s.device)});
}
