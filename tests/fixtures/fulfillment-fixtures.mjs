export const partialOrder={title:'부분 배송 주문 검토',orderId:'order-202612',items:[{id:'jacket',label:'코튼 워크 재킷',ordered:4,cancelled:1,unitPrice:39000},{id:'bag',label:'캔버스 가방',ordered:3,cancelled:0,unitPrice:24000}],shipments:[
 {id:'box-a',label:'배송 상자 A',state:'delivered',note:'인도 기록 있음',lines:[{itemId:'jacket',quantity:2},{itemId:'bag',quantity:1}]},
 {id:'box-b',label:'배송 상자 B',state:'shipped',note:'운송 중 기록',lines:[{itemId:'jacket',quantity:1}]},
 {id:'box-c',label:'배송 상자 C',state:'lost',note:'분실 신고 기록',lines:[{itemId:'bag',quantity:1}]}
 ],returns:[{id:'return-a',shipmentId:'box-a',itemId:'jacket',quantity:1,state:'refunded',refund:35000,note:'부분 환불 기록'},{id:'return-b',shipmentId:'box-a',itemId:'jacket',quantity:1,state:'requested',refund:null,note:'회수 요청 상태'},{id:'return-c',shipmentId:'box-a',itemId:'bag',quantity:1,state:'rejected',refund:null,note:'거절 기록'}]};
export const unshippedOrder={...partialOrder,title:'배송 전 주문 검토',shipments:[],returns:[]};
