export const serviceTopologyFixture={title:'주문 처리 의존성',services:[
 {id:'gateway',label:'API Gateway',status:'healthy',note:'최근 관측 정상'},
 {id:'orders',label:'주문 서비스',status:'degraded',note:'응답 지연 관측'},
 {id:'stock',label:'재고 서비스',status:'down',note:'실패 응답 관측'},
 {id:'queue',label:'이벤트 큐',status:'unknown',note:'상태 수집 없음'},
 {id:'worker',label:'비동기 작업자',status:'healthy',note:'최근 관측 정상'}
 ],links:[{from:'gateway',to:'orders',status:'observed'},{from:'orders',to:'stock',status:'observed'},{from:'stock',to:'orders',status:'observed'},{from:'orders',to:'queue',status:'unknown'},{from:'queue',to:'worker',status:'observed'}]};
export const isolatedTopology={title:'독립 서비스 관측',services:[{id:'alone',label:'독립 서비스',status:'unknown',note:'관측 기록 없음'}],links:[]};

export const TOPOLOGY_PRESETS=Object.freeze([Object.freeze({id:'order',label:'주문 서비스 관제',description:'순환 의존성, 장애와 미확인 링크'}),Object.freeze({id:'isolated',label:'관측 없음',description:'연결 기록 없는 서비스'})]);
export function topologyPresetInput(id){const value=id==='order'?serviceTopologyFixture:id==='isolated'?isolatedTopology:null;return value?JSON.parse(JSON.stringify(value)):null;}
