export const seatLayout={kind:'seat',title:'공연장 좌석 선택',width:8,height:4,selectionLimit:2,routes:[],points:[
 ...Array.from({length:12},(_,i)=>({id:'s'+(i+1),label:String.fromCharCode(65+Math.floor(i/4))+(i%4+1),x:[0,1,4,5][i%4],y:Math.floor(i/4),status:i===2?'reserved':i===5?'unavailable':'available',accessible:i===8||i===9,note:i===8||i===9?'접근 가능 좌석':'일반 좌석'}))
]};
export const locationLayout={kind:'location',title:'물류 경유지 검토',width:8,height:5,selectionLimit:1,points:[
 {id:'hub',label:'중앙 물류센터',x:1,y:1,status:'open',accessible:null,note:'출발 기록'},
 {id:'north',label:'북부 집하점',x:4,y:0,status:'open',accessible:null,note:'집하 완료'},
 {id:'east',label:'동부 배송 거점',x:6,y:3,status:'closed',accessible:null,note:'운영 종료 기록'},
 {id:'south',label:'남부 분류 시설',x:2,y:4,status:'unknown',accessible:null,note:'상태 미수집'},
 {id:'missing',label:'위치 미수집 지점',x:null,y:null,status:'unknown',accessible:null,note:'좌표가 제공되지 않음'}
 ],routes:[{id:'main',label:'기록된 배송 경로',status:'recorded',pointIds:['hub','north','east']},{id:'candidate',label:'미확인 연결',status:'unknown',pointIds:['hub','south']}]};
export const emptyLocation={...locationLayout,points:[],routes:[]};

export const facilityLayout={kind:'facility',title:'생산 시설 상태 검토',width:7,height:5,selectionLimit:1,routes:[],points:[
 {id:'press',label:'프레스 01',x:0,y:1,status:'healthy',accessible:null,note:'정상 관측 기록'},
 {id:'motor',label:'구동 모터 02',x:2,y:1,status:'warning',accessible:null,note:'진동 경고 기록'},
 {id:'pump',label:'냉각 펌프 03',x:4,y:3,status:'fault',accessible:null,note:'장애 이벤트 기록'},
 {id:'sensor',label:'온도 센서 04',x:6,y:0,status:'unknown',accessible:null,note:'응답 미수집'},
 {id:'offline',label:'미등록 위치 센서',x:null,y:null,status:'unknown',accessible:null,note:'위치 및 측정값 없음'}
]};
export const SPATIAL_PRESETS=Object.freeze([Object.freeze({id:'seat',label:'공연장 좌석',description:'선택 한도와 접근 가능 좌석'}),Object.freeze({id:'location',label:'물류 위치·경로',description:'기록 경로와 누락 좌표'}),Object.freeze({id:'facility',label:'시설 상태 관제',description:'정상·경고·장애·미수집 상태'}),Object.freeze({id:'empty',label:'빈 위치 기록',description:'표시할 장소 없음'})]);
export function spatialPresetInput(id){const value=new Map([['seat',seatLayout],['location',locationLayout],['facility',facilityLayout],['empty',emptyLocation]]).get(id);return value?JSON.parse(JSON.stringify(value)):null;}
