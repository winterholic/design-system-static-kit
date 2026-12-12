export const agentFixture={
 title:'에이전트 작업 기록',model:'합성 모델 A',
 steps:[{id:'search',label:'근거 검색',dependsOn:[],approval:false},{id:'write',label:'외부 변경',dependsOn:['search'],approval:true}],
 events:[{id:'e1',stepId:'search',at:0,kind:'running',summary:'검색 시작'},{id:'e2',stepId:'search',at:120,kind:'completed',summary:'기록된 검색 결과'},{id:'e3',stepId:'write',at:130,kind:'awaiting',summary:'승인 대기'}],
 messages:[{id:'m1',role:'user',text:'기록을 검토하고 변경안을 작성해 줘.',sourceIds:[],attachmentIds:['a1']},{id:'m2',role:'assistant',text:'제공된 근거에서 변경안을 확인했습니다. 아직 실행하지 않았습니다.',sourceIds:['s1'],attachmentIds:[]}],
 sources:[{id:'s1',title:'합성 정책 문서',locator:'3절',excerpt:'변경 전 승인 필요'}],
 attachments:[{id:'a1',name:'검토 대상.txt',status:'available'}]
};
export const rejectedAgent={...agentFixture,events:[...agentFixture.events,{id:'e4',stepId:'write',at:140,kind:'rejected',summary:'승인 거부'}]};
export const failedAgent={...agentFixture,events:[...agentFixture.events,{id:'e4',stepId:'write',at:140,kind:'approved',summary:'승인 기록'},{id:'e5',stepId:'write',at:150,kind:'running',summary:'실행 시작'},{id:'e6',stepId:'write',at:170,kind:'failed',summary:'기록된 실행 실패'}]};
export const emptyAgent={...agentFixture,events:[],sources:[],attachments:[],messages:[{id:'m1',role:'user',text:'상태를 확인해 줘.',sourceIds:[],attachmentIds:[]},{id:'m2',role:'assistant',text:'아직 확인할 실행 기록이 없습니다.',sourceIds:[],attachmentIds:[]}]};

export const branchingAgent={...agentFixture,
 title:'분기형 실행 기록',
 steps:[{id:'search',label:'근거 검색',dependsOn:[],approval:false},{id:'check',label:'정책 검토',dependsOn:['search'],approval:false},{id:'draft',label:'초안 작성',dependsOn:['search'],approval:false},{id:'write',label:'외부 변경',dependsOn:['check','draft'],approval:true}],
 events:[{id:'b1',stepId:'search',at:0,kind:'running',summary:'검색 시작'},{id:'b2',stepId:'search',at:10,kind:'completed',summary:'검색 완료'},{id:'b3',stepId:'check',at:11,kind:'running',summary:'검토 시작'},{id:'b4',stepId:'draft',at:12,kind:'running',summary:'초안 시작'},{id:'b5',stepId:'check',at:20,kind:'failed',summary:'검토 실패'},{id:'b6',stepId:'draft',at:21,kind:'completed',summary:'초안 완료'}]
};
