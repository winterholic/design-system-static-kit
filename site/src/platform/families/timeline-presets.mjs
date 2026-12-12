export const projectTimeline={kind:'project',title:'제품 출시 일정',origin:'2026-12-14T09:00:00+09:00',duration:7200,step:1440,tracks:[{id:'design',label:'제품 디자인',locked:false},{id:'engineering',label:'개발',locked:false},{id:'qa',label:'검증',locked:false}],intervals:[
 {id:'research',trackId:'design',label:'사용자 흐름 정리',start:0,end:1440,status:'done',dependsOn:[]},
 {id:'spec',trackId:'design',label:'상세 설계',start:1440,end:4320,status:'delayed',dependsOn:['research']},
 {id:'build',trackId:'engineering',label:'구현',start:2880,end:5760,status:'active',dependsOn:['spec']},
 {id:'review',trackId:'engineering',label:'독립 계약 검토',start:2880,end:4320,status:'planned',dependsOn:['research']},
 {id:'verify',trackId:'qa',label:'종단 검증',start:5760,end:7200,status:'blocked',dependsOn:['build']}
]};
export const reservationTimeline={kind:'reservation',title:'회의실 예약 현황',origin:'2026-12-14T09:00:00+09:00',duration:540,step:60,tracks:[{id:'room-a',label:'회의실 A',locked:false},{id:'room-b',label:'회의실 B',locked:false},{id:'room-c',label:'점검 중 회의실',locked:true}],intervals:[
 {id:'r1',trackId:'room-a',label:'제품 리뷰',start:60,end:180,status:'confirmed',dependsOn:[]},
 {id:'r2',trackId:'room-a',label:'고객 인터뷰',start:120,end:240,status:'tentative',dependsOn:[]},
 {id:'r3',trackId:'room-a',label:'취소된 예약',start:90,end:120,status:'cancelled',dependsOn:[]},
 {id:'r4',trackId:'room-a',label:'후속 회의',start:240,end:300,status:'confirmed',dependsOn:[]},
 {id:'r5',trackId:'room-c',label:'시설 점검',start:0,end:540,status:'unavailable',dependsOn:[]}
]};
export const mediaTimeline={kind:'media',title:'제품 소개 영상 컷 편집',origin:null,duration:120,step:20,tracks:[{id:'video',label:'V1 · 영상',locked:false},{id:'audio',label:'A1 · 오디오',locked:true},{id:'caption',label:'T1 · 자막',locked:false}],intervals:[
 {id:'intro',trackId:'video',label:'오프닝 컷',start:0,end:30,status:'ready',dependsOn:[]},
 {id:'demo',trackId:'video',label:'제품 시연 컷',start:25,end:85,status:'ready',dependsOn:[]},
 {id:'end',trackId:'video',label:'마무리 컷',start:85,end:120,status:'missing',dependsOn:[]},
 {id:'music',trackId:'audio',label:'배경 음악',start:0,end:120,status:'ready',dependsOn:[]}
]};
export const emptyTimeline={...reservationTimeline,intervals:[]};

export const TIMELINE_PRESETS=Object.freeze([Object.freeze({id:'project',label:'프로젝트 간트',description:'병렬 작업과 선행 일정 검토'}),Object.freeze({id:'reservation',label:'자원 예약',description:'중복 예약, 잠긴 자원과 빈 트랙'}),Object.freeze({id:'media',label:'영상 멀티트랙',description:'클립 겹침과 로컬 재생 위치'}),Object.freeze({id:'empty',label:'빈 예약표',description:'구간 기록 없음'})]);
export function timelinePresetInput(id){const value=new Map([['project',projectTimeline],['reservation',reservationTimeline],['media',mediaTimeline],['empty',emptyTimeline]]).get(id);return value?JSON.parse(JSON.stringify(value)):null;}
