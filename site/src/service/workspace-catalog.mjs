// Shared metadata for discovery, exact dispatch and bounded composition. Listing never compiles.
import {assembleAgentRun,AGENT_RUN_PRESETS} from './agent-run.mjs';
import {assembleServiceTopology,TOPOLOGY_PRESETS} from './service-topology.mjs';
import {assembleTimeline,TIMELINE_PRESETS} from './timeline.mjs';
import {assembleSpatial,SPATIAL_PRESETS} from './spatial.mjs';
import {assembleTradeWorkspace,TRADE_PRESETS} from './trade-workspace.mjs';
import {assembleCivicLearningWorkspace,CIVIC_LEARNING_PRESETS} from './civic-learning-workspace.mjs';
import {assembleExpressionWorkspace,EXPRESSION_PRESETS} from './expression-workspace.mjs';
import {guard,ok,fail,isPlain,badRequest,jsonClone} from './envelope.mjs';
import {escapeHTML} from '../escape-html.mjs';
import {readableWorkspaceHTML} from '../platform/families/workspace-readable.mjs';
export const WORKSPACE_VERSIONS=Object.freeze([1,2]);
const groups=[
 ['agent-runs','AI 실행',AGENT_RUN_PRESETS,assembleAgentRun],
 ['topology','서비스 관계',TOPOLOGY_PRESETS,assembleServiceTopology],
 ['timeline','시간·일정',TIMELINE_PRESETS,assembleTimeline],
 ['spatial','공간·시설',SPATIAL_PRESETS,assembleSpatial],
 ['trade','상거래·금융',TRADE_PRESETS,assembleTradeWorkspace],
 ['civic-learning','교육·기록·신청',CIVIC_LEARNING_PRESETS,assembleCivicLearningWorkspace],
 ['expression','창작·시각화',EXPRESSION_PRESETS,assembleExpressionWorkspace],
];
const records=new Map(groups.flatMap(([group,groupLabel,presets,assemble])=>presets.map(p=>[group+':'+p.id,{assemble,meta:Object.freeze({id:group+':'+p.id,group,groupLabel,preset:p.id,label:p.label,description:p.description,kind:p.kind??null,status:'synthetic-candidate',studio:'/studio/'+group,service:'assembleWorkspaceSpecimen'})}])));
const domains=[
  {
    "id": "D01",
    "label": "SaaS 운영",
    "task": "구독·사용량·통합 관리",
    "materials": "사용량 메터, 플랜 비교 행렬, 사용량 경고",
    "edge": "한도 초과, 연동 실패",
    "relation": "related-only",
    "specimens": [
      "topology:order"
    ],
    "legacyPath": null
  },
  {
    "id": "D02",
    "label": "ERP·백오피스",
    "task": "대량 주문/재고 편집",
    "materials": "편집 그리드, 고정 열, 일괄 작업, 합계",
    "edge": "부분 실패, 긴 열, 권한",
    "relation": "related-only",
    "specimens": [
      "trade:ledger",
      "trade:partial-order"
    ],
    "legacyPath": "/studio/assemble?purpose=erp-dashboard"
  },
  {
    "id": "D03",
    "label": "CRM·영업",
    "task": "고객 상세·파이프라인",
    "materials": "단계 보드, 활동 연표, 연락처·다중 조건 필터",
    "edge": "중복, 미배정",
    "relation": "related-only",
    "specimens": [
      "civic-learning:applicants"
    ],
    "legacyPath": null
  },
  {
    "id": "D04",
    "label": "개발 도구·IDE",
    "task": "파일/코드/터미널 작업대",
    "materials": "트리, 분할 패널, 코드 탭, 콘솔 출력",
    "edge": "빌드 오류, 긴 경로",
    "relation": "gap",
    "specimens": [],
    "legacyPath": "/studio/workspaces?scenario=ide"
  },
  {
    "id": "D05",
    "label": "API·운영 관측",
    "task": "API 요청·응답·트레이스",
    "materials": "헤더 편집, 요청/응답 비교, 로그 타임라인",
    "edge": "타임아웃, 마스킹, 오류",
    "relation": "gap",
    "specimens": [],
    "legacyPath": "/studio/workspaces?scenario=timeout"
  },
  {
    "id": "D06",
    "label": "AI 어시스턴트",
    "task": "대화·출처·도구 상태",
    "materials": "메시지 세그먼트, 근거 패널, 승인/거부, 첨부",
    "edge": "도구 실패, 취소, 출처 없음",
    "relation": "task-candidate",
    "specimens": [
      "agent-runs:approval",
      "agent-runs:failed"
    ],
    "legacyPath": null
  },
  {
    "id": "D07",
    "label": "에이전트·노코드",
    "task": "실행 흐름 시각화",
    "materials": "노드/포트/엣지, 실행 상태, 속성 검사기",
    "edge": "순환/누락 연결, 실패, 키보드 대안",
    "relation": "task-candidate",
    "specimens": [
      "agent-runs:branching"
    ],
    "legacyPath": null
  },
  {
    "id": "D08",
    "label": "데이터 분석·BI",
    "task": "비교 분석과 피벗",
    "materials": "피벗형 표, 데이터 선택, 범례·브러시, 비교 패널",
    "edge": "결측·이상값·빈 필터",
    "relation": "task-candidate",
    "specimens": [
      "expression:matrix",
      "expression:boxplot"
    ],
    "legacyPath": null
  },
  {
    "id": "D09",
    "label": "프로젝트 관리",
    "task": "일정·의존성·업무 배정",
    "materials": "간트, 기간 막대, 충돌 상태, 의존성 목록",
    "edge": "지연, 겹침, 미지정",
    "relation": "task-candidate",
    "specimens": [
      "timeline:project"
    ],
    "legacyPath": null
  },
  {
    "id": "D10",
    "label": "협업·문서",
    "task": "문서 읽기·댓글·변경",
    "materials": "블록 구조, 인라인 주석, 버전 비교",
    "edge": "댓글 해결, 읽기 전용",
    "relation": "gap",
    "specimens": [],
    "legacyPath": null
  },
  {
    "id": "D11",
    "label": "디자인·편집 도구",
    "task": "캔버스·레이어·속성",
    "materials": "레이어 트리, 도구 팔레트, 룰러, 인스펙터",
    "edge": "선택 없음, 잠금, overflow",
    "relation": "task-candidate",
    "specimens": [
      "expression:layers"
    ],
    "legacyPath": null
  },
  {
    "id": "D12",
    "label": "보안·관제",
    "task": "사건 조사·정책 점검",
    "materials": "우선순위 큐, 증거 타임라인, 권한 행렬",
    "edge": "거부, 민감값 마스킹",
    "relation": "related-only",
    "specimens": [
      "agent-runs:rejected",
      "topology:order"
    ],
    "legacyPath": null
  },
  {
    "id": "D13",
    "label": "IT 인프라·SRE",
    "task": "서비스 의존성과 장애 추적",
    "materials": "서비스 그래프, 로그 필터, 시간 범위, 상태",
    "edge": "장애, 불완전 수집",
    "relation": "task-candidate",
    "specimens": [
      "topology:order",
      "topology:isolated"
    ],
    "legacyPath": null
  },
  {
    "id": "D14",
    "label": "금융·은행",
    "task": "계좌·거래·내역",
    "materials": "잔액 흐름, 거래 상세, 범주 분류",
    "edge": "미결제, 음수, 보안 표시",
    "relation": "related-only",
    "specimens": [
      "trade:ledger"
    ],
    "legacyPath": null
  },
  {
    "id": "D15",
    "label": "투자·거래 화면",
    "task": "호가/포트폴리오 견본",
    "materials": "호가창, 주문 입력 견본, 시계열/체결 목록",
    "edge": "시장 데이터 없음, 지연; 실제 거래 금지",
    "relation": "task-candidate",
    "specimens": [
      "trade:market",
      "trade:market-missing"
    ],
    "legacyPath": null
  },
  {
    "id": "D16",
    "label": "회계·세금",
    "task": "원장·대사·결산",
    "materials": "차변/대변, 소계, 조정 행, 전표 비교",
    "edge": "불균형, 반올림",
    "relation": "task-candidate",
    "specimens": [
      "trade:ledger"
    ],
    "legacyPath": null
  },
  {
    "id": "D17",
    "label": "보험·핀테크",
    "task": "보험 비교·신청",
    "materials": "단계 폼, 보장 비교, 서류 체크",
    "edge": "누락, 신청 오류",
    "relation": "related-only",
    "specimens": [
      "civic-learning:civic-correction"
    ],
    "legacyPath": null
  },
  {
    "id": "D18",
    "label": "커머스",
    "task": "상품 탐색·구매 견본",
    "materials": "옵션 매트릭스, 스와치, 장바구니, 배송 요약",
    "edge": "품절, 할인/세금, 긴 이름",
    "relation": "task-candidate",
    "specimens": [
      "trade:product",
      "trade:empty-cart"
    ],
    "legacyPath": null
  },
  {
    "id": "D19",
    "label": "마켓플레이스",
    "task": "판매자·상품·신뢰 비교",
    "materials": "다면 비교, 평가 분포, 판매자 요약",
    "edge": "판매중지, 검증 정보 없음",
    "relation": "related-only",
    "specimens": [
      "trade:product"
    ],
    "legacyPath": null
  },
  {
    "id": "D20",
    "label": "주문·물류",
    "task": "운송 상태·반품",
    "materials": "경로 요약, 이벤트 연표, 품목/박스 목록",
    "edge": "부분 배송, 분실, 반품",
    "relation": "task-candidate",
    "specimens": [
      "trade:partial-order",
      "trade:unshipped",
      "spatial:location"
    ],
    "legacyPath": null
  },
  {
    "id": "D21",
    "label": "교통·모빌리티",
    "task": "위치/경로 탐색",
    "materials": "지도형 로컬 견본, 정류장, 경로 목록, 레이어",
    "edge": "경로 없음, 위치 미승인",
    "relation": "task-candidate",
    "specimens": [
      "spatial:location",
      "spatial:empty"
    ],
    "legacyPath": null
  },
  {
    "id": "D22",
    "label": "여행·숙박",
    "task": "숙소 검색·예약",
    "materials": "위치 결과 분할, 객실·날짜·요금 비교",
    "edge": "예약 불가, 날짜 경계",
    "relation": "related-only",
    "specimens": [
      "timeline:reservation"
    ],
    "legacyPath": null
  },
  {
    "id": "D23",
    "label": "예약·좌석",
    "task": "시간표/좌석 선택",
    "materials": "예약 격자, 좌석 맵, 선택 트레이",
    "edge": "충돌, 매진, 접근 가능한 좌석",
    "relation": "task-candidate",
    "specimens": [
      "spatial:seat",
      "timeline:reservation"
    ],
    "legacyPath": null
  },
  {
    "id": "D24",
    "label": "부동산",
    "task": "매물 비교·지역",
    "materials": "지도형 목록, 가격/면적 비교, 사진 탐색",
    "edge": "누락 좌표, 사진 없음",
    "relation": "related-only",
    "specimens": [
      "spatial:location"
    ],
    "legacyPath": null
  },
  {
    "id": "D25",
    "label": "음식·배달",
    "task": "메뉴·옵션·장바구니",
    "materials": "옵션 그룹, 필수/선택, 주문 상태",
    "edge": "영업 종료, 재고 없음",
    "relation": "related-only",
    "specimens": [
      "trade:product"
    ],
    "legacyPath": null
  },
  {
    "id": "D26",
    "label": "교육·LMS",
    "task": "강의·학습 진도",
    "materials": "과정 트리, 시험 문항, 제출/결과, 루브릭",
    "edge": "재시험, 미제출, 시간 종료",
    "relation": "task-candidate",
    "specimens": [
      "civic-learning:assessment",
      "civic-learning:assessment-expired"
    ],
    "legacyPath": null
  },
  {
    "id": "D27",
    "label": "채용·인사",
    "task": "지원자 단계·평가",
    "materials": "지원자 카드, 인터뷰 일정, 비교 평가",
    "edge": "비공개 정보, 탈락 상태",
    "relation": "task-candidate",
    "specimens": [
      "civic-learning:applicants",
      "civic-learning:applicants-restricted"
    ],
    "legacyPath": null
  },
  {
    "id": "D28",
    "label": "의료·병원",
    "task": "방문 기록/진료 일정 견본",
    "materials": "환자 요약, 기록 연표, 측정값, 예약",
    "edge": "미측정·민감값; 진단 기능 아님",
    "relation": "task-candidate",
    "specimens": [
      "civic-learning:visits",
      "civic-learning:visits-restricted"
    ],
    "legacyPath": null
  },
  {
    "id": "D29",
    "label": "웰니스·운동",
    "task": "기록·운동 계획",
    "materials": "구간/세트 기록, 목표 진행, 달력",
    "edge": "기록 없음, 휴식일",
    "relation": "related-only",
    "specimens": [
      "timeline:project"
    ],
    "legacyPath": null
  },
  {
    "id": "D30",
    "label": "연구·과학",
    "task": "실험 비교·기록",
    "materials": "실험 표, 오차 범위, 메타데이터, 이미지 비교",
    "edge": "결측·단위 불일치",
    "relation": "task-candidate",
    "specimens": [
      "expression:interval",
      "expression:boxplot",
      "expression:matrix"
    ],
    "legacyPath": null
  },
  {
    "id": "D31",
    "label": "뉴스·출판",
    "task": "기사·섹션·아카이브",
    "materials": "제호, 리드/본문, 다단 편집, 관련 글",
    "edge": "긴 제목, 이미지 없음",
    "relation": "related-only",
    "specimens": [
      "expression:portfolio"
    ],
    "legacyPath": null
  },
  {
    "id": "D32",
    "label": "커뮤니티·소셜",
    "task": "피드·스레드·신고",
    "materials": "중첩 대화, 투표, 반응, 콘텐츠 상태",
    "edge": "삭제, 차단, 댓글 깊이",
    "relation": "related-only",
    "specimens": [
      "agent-runs:empty"
    ],
    "legacyPath": null
  },
  {
    "id": "D33",
    "label": "메시징·상담",
    "task": "대화 및 문의 큐",
    "materials": "스레드, 첨부/읽음/실패, 대화 검색",
    "edge": "전송 실패, 긴 대화",
    "relation": "related-only",
    "specimens": [
      "agent-runs:approval"
    ],
    "legacyPath": null
  },
  {
    "id": "D34",
    "label": "음악·오디오",
    "task": "재생목록·파형 견본",
    "materials": "파형, 재생 헤드, 큐·트랙 목록",
    "edge": "미디어 없음, 로딩",
    "relation": "task-candidate",
    "specimens": [
      "expression:waveform",
      "expression:waveform-empty"
    ],
    "legacyPath": null
  },
  {
    "id": "D35",
    "label": "영상·콘텐츠 제작",
    "task": "멀티트랙 편집 견본",
    "materials": "타임라인, 클립, 재생 헤드, 속성",
    "edge": "겹침, 잠긴 트랙",
    "relation": "task-candidate",
    "specimens": [
      "timeline:media",
      "expression:waveform"
    ],
    "legacyPath": null
  },
  {
    "id": "D36",
    "label": "게임·e스포츠",
    "task": "인벤토리·랭킹",
    "materials": "슬롯 격자, 스탯, 브래킷, 진행",
    "edge": "비어 있는 슬롯, 동점",
    "relation": "task-candidate",
    "specimens": [
      "expression:inventory"
    ],
    "legacyPath": null
  },
  {
    "id": "D37",
    "label": "공공·시민 서비스",
    "task": "신청·안내·처리 현황",
    "materials": "필수 서류, 단계 폼, 접근성 중심 목록",
    "edge": "권한·서류 누락",
    "relation": "task-candidate",
    "specimens": [
      "civic-learning:civic",
      "civic-learning:civic-correction"
    ],
    "legacyPath": null
  },
  {
    "id": "D38",
    "label": "산업·IoT",
    "task": "설비/센서 관제 견본",
    "materials": "상태 패널, 경보 큐, 시설 도면, 시계열",
    "edge": "센서 미응답, 상태 불명",
    "relation": "task-candidate",
    "specimens": [
      "spatial:facility"
    ],
    "legacyPath": null
  },
  {
    "id": "D39",
    "label": "제조·공급망",
    "task": "생산·배차 일정",
    "materials": "자원 시간표, 자재/용량 표, 충돌",
    "edge": "부족, 대기, 일정 변경",
    "relation": "related-only",
    "specimens": [
      "timeline:reservation",
      "spatial:facility"
    ],
    "legacyPath": null
  },
  {
    "id": "D40",
    "label": "예술·브랜드·포트폴리오",
    "task": "작품·제품 이야기",
    "materials": "미디어 중심 비대칭 레이아웃, 비교/전시, 편집형 섹션",
    "edge": "다양한 이미지 비율, 긴 설명",
    "relation": "task-candidate",
    "specimens": [
      "expression:portfolio"
    ],
    "legacyPath": null
  }
];
export const WORKSPACE_DOMAINS=Object.freeze(domains.map(d=>Object.freeze({...d,specimens:Object.freeze(d.specimens)})));
export const WORKSPACE_SPECIMENS=Object.freeze([...records.values()].map(r=>r.meta));
const presetBoards=[
 {id:'incident-review',label:'서비스 장애 검토',description:'서비스 관계·에이전트 실행·프로젝트 일정',items:['topology:order','agent-runs:branching','timeline:project']},
 {id:'order-review',label:'주문 운영 검토',description:'부분 배송·물류 위치·회계 대사',items:['trade:partial-order','spatial:location','trade:ledger']},
 {id:'creative-review',label:'미디어 제작 검토',description:'영상 시간축·오디오 파형·레이어 편집',items:['timeline:media','expression:waveform','expression:layers']},
 {id:'research-review',label:'연구 결과 검토',description:'측정 범위·분포·관측 행렬',items:['expression:interval','expression:boxplot','expression:matrix']},
 {id:'facility-review',label:'시설·예약 검토',description:'시설 상태·예약 시간표·좌석',items:['spatial:facility','timeline:reservation','spatial:seat']},
 {id:'learning-review',label:'학습 기록 검토',description:'진행 평가·시간 종료·제출 결과',items:['civic-learning:assessment','civic-learning:assessment-expired','civic-learning:assessment-submitted']},
];
export const WORKSPACE_BOARDS=Object.freeze(presetBoards.map(p=>Object.freeze({...p,items:Object.freeze(p.items)})));
const exact=(o,keys)=>isPlain(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const validMode=m=>['light','dark'].includes(m);
const reject=(p,m)=>fail([badRequest(p,m)]);
export function listWorkspaceSpecimens(request={}){
 return guard(()=>{
  if(!isPlain(request)||Object.keys(request).some(k=>!['q','group','domain'].includes(k)))return reject('$args','Invalid workspace filters');
  const {q='',group='',domain=''}=request;
  if(typeof q!=='string'||q.length>80||typeof group!=='string'||typeof domain!=='string'||(group&&!groups.some(g=>g[0]===group))||(domain&&!domains.some(d=>d.id===domain)))return reject('$args','Invalid filter value');
  const selected=domain?domains.find(d=>d.id===domain):null,needle=q.trim().toLowerCase();
  const items=WORKSPACE_SPECIMENS.filter(p=>(!group||p.group===group)&&(!selected||selected.specimens.includes(p.id))&&(!needle||[p.id,p.groupLabel,p.label,p.description].some(x=>x.toLowerCase().includes(needle))));
  return ok({items,groups:groups.map(([id,label])=>({id,label})),domains:WORKSPACE_DOMAINS,boards:WORKSPACE_BOARDS});
 });
}
// Opt-in same-realm reuse: the identity of a Core-issued response is the
// capability. Keep an independent snapshot of the board evidence; never
// trust a caller's edited response, raw HTML, or serialized lookalike.
const retainedSpecimens=new WeakMap();
export function assembleWorkspaceSpecimen(request,options){
 return guard(()=>{
  if(!exact(request,['version','id','mode'])||!WORKSPACE_VERSIONS.includes(request.version)||!validMode(request.mode)||typeof request.id!=='string')return reject('$args','Expected {version:1|2,id,mode}');
  if(options!==undefined&&(!exact(options,['retainForBoard'])||options.retainForBoard!==true))return reject('$args.opts','Expected {retainForBoard:true}');
  const record=records.get(request.id);if(!record)return reject('$args.id','Unknown workspace specimen');
  const r=record.assemble({preset:record.meta.preset,mode:request.mode});if(!r.ok)return r;
  const result=ok({meta:record.meta,request:{version:request.version,id:request.id,mode:request.mode},...r.value,...(request.version===2?{standalone:readableWorkspaceHTML(r.value.standalone,record.meta.groupLabel,record.meta.group,record.meta.kind)}:{})});
  if(options?.retainForBoard===true){const {meta,standalone,request,envelope,baseBlueprint}=result.value;retainedSpecimens.set(result,{meta,standalone,evidence:jsonClone({request,envelope,baseBlueprint})});}
  return result;
 });
}
const attr=escapeHTML;
export function assembleWorkspaceBoard(request,options){
 return guard(()=>{
  if(!exact(request,['version','mode','layout','items'])||!WORKSPACE_VERSIONS.includes(request.version)||!validMode(request.mode)||!['columns','stack'].includes(request.layout)||!Array.isArray(request.items)||request.items.length<2||request.items.length>3||request.items.some(id=>typeof id!=='string'||!records.has(id))||new Set(request.items).size!==request.items.length)return reject('$args','Expected 2–3 distinct registered specimen ids, mode and layout');
  const panels=[];
  if(options!==undefined&&(!exact(options,['resolveSpecimen'])||typeof options.resolveSpecimen!=='function'))return reject('$args.opts','Expected {resolveSpecimen:function}');
  for(const id of request.items){
   const q={version:request.version,id,mode:request.mode};
   let retained;
   if(options){try{retained=retainedSpecimens.get(options.resolveSpecimen({...q}));}catch{/* A failing optimization must not change the canonical output. */}}
   const known=retained?.evidence.request;
   if(known&&known.version===q.version&&known.id===q.id&&known.mode===q.mode){panels.push({meta:retained.meta,standalone:retained.standalone,...jsonClone(retained.evidence)});continue;}
   const r=assembleWorkspaceSpecimen(q);if(!r.ok)return r;panels.push(r.value);
  }
  const envelope={version:request.version,mode:request.mode,layout:request.layout,items:[...request.items]};
  // Each canonical Core document keeps its own IDs, styles and local runtime.
  // The opaque iframe deliberately disallows same-origin, forms, navigation and storage.
  const content=panels.map(p=>'<section><h2>'+escapeHTML(p.meta.label)+'</h2><p>'+escapeHTML(p.meta.description)+'</p><iframe sandbox="allow-scripts" title="'+attr(p.meta.label)+'" srcdoc="'+attr(p.standalone)+'"></iframe></section>').join('');
  const standalone='<!doctype html><html lang="ko" data-theme="'+request.mode+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="'+request.mode+'"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; frame-src \'self\' about:; img-src data:; base-uri \'none\'; form-action \'none\'; connect-src \'none\'"><title>전문 작업 공간 보드</title><style>html{color-scheme:'+request.mode+'}*{box-sizing:border-box}body{margin:0;padding:24px;font:16px/1.5 system-ui,sans-serif;background:Canvas;color:CanvasText}main{display:grid;grid-template-columns:'+ (request.layout==='columns'?'repeat(auto-fit,minmax(min(100%,480px),1fr))':'minmax(0,1fr)')+';gap:20px}section{min-width:0;border:1px solid GrayText;padding:16px}h1,h2,p{margin:0 0 12px;overflow-wrap:anywhere}iframe{display:block;width:100%;height:840px;border:1px solid GrayText;background:Canvas}@media(max-width:640px){body{padding:12px}section{padding:8px}}</style></head><body><header><h1>전문 작업 공간 보드</h1><p>독립 합성 견본 '+panels.length+'개 · 패널 간 데이터와 로컬 초안은 연동되지 않습니다.</p></header><main>'+content+'</main></body></html>';
  return ok({envelope,standalone,panels:panels.map(p=>({id:p.meta.id,label:p.meta.label,envelope:p.envelope,baseBlueprint:p.baseBlueprint,...(request.version===2?{request:p.request}:{})})),boundary:'isolated-documents'});
 });
}
