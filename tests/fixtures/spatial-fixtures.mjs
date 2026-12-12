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
