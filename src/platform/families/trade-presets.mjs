export const commerceFixture={title:'의류 상품 옵션 및 장바구니',product:'코튼 워크 재킷',colors:[{id:'navy',label:'네이비',hex:'#24344b'},{id:'sand',label:'샌드',hex:'#b8a48c'}],sizes:[{id:'s',label:'S'},{id:'m',label:'M'},{id:'l',label:'L'}],variants:[
 {id:'navy-s',colorId:'navy',sizeId:'s',price:39000,originalPrice:49000,stock:4},
 {id:'navy-m',colorId:'navy',sizeId:'m',price:39000,originalPrice:49000,stock:0},
 {id:'navy-l',colorId:'navy',sizeId:'l',price:42000,originalPrice:49000,stock:2},
 {id:'sand-s',colorId:'sand',sizeId:'s',price:39000,originalPrice:49000,stock:3},
 {id:'sand-m',colorId:'sand',sizeId:'m',price:41000,originalPrice:49000,stock:5}
 ],shipping:{fee:3000,freeAt:70000},cart:[{variantId:'navy-s',quantity:1}]};
export const emptyCommerce={...commerceFixture,cart:[]};

export const partialOrder={title:'부분 배송 주문 검토',orderId:'order-202612',items:[{id:'jacket',label:'코튼 워크 재킷',ordered:4,cancelled:1,unitPrice:39000},{id:'bag',label:'캔버스 가방',ordered:3,cancelled:0,unitPrice:24000}],shipments:[
 {id:'box-a',label:'배송 상자 A',state:'delivered',note:'인도 기록 있음',lines:[{itemId:'jacket',quantity:2},{itemId:'bag',quantity:1}]},
 {id:'box-b',label:'배송 상자 B',state:'shipped',note:'운송 중 기록',lines:[{itemId:'jacket',quantity:1}]},
 {id:'box-c',label:'배송 상자 C',state:'lost',note:'분실 신고 기록',lines:[{itemId:'bag',quantity:1}]}
 ],returns:[{id:'return-a',shipmentId:'box-a',itemId:'jacket',quantity:1,state:'refunded',refund:35000,note:'부분 환불 기록'},{id:'return-b',shipmentId:'box-a',itemId:'jacket',quantity:1,state:'requested',refund:null,note:'회수 요청 상태'},{id:'return-c',shipmentId:'box-a',itemId:'bag',quantity:1,state:'rejected',refund:null,note:'거절 기록'}]};
export const unshippedOrder={...partialOrder,title:'배송 전 주문 검토',shipments:[],returns:[]};

export const marketFixture={title:'모의 호가·체결 작업 공간',symbol:'DEMO-KRW',state:'delayed',asOf:'14:30:00',tickSize:100,bids:[{price:50100,quantity:120},{price:50000,quantity:340},{price:49900,quantity:180}],asks:[{price:50200,quantity:80},{price:50300,quantity:210},{price:50400,quantity:150}],trades:[{id:'trade-a',time:'14:29:59',price:50200,quantity:12,side:'buy'},{id:'trade-b',time:'14:29:55',price:50100,quantity:30,side:'sell'},{id:'trade-c',time:'14:29:50',price:50100,quantity:5,side:'unknown'}]};
export const unavailableMarket={...marketFixture,state:'unavailable',asOf:null,bids:[],asks:[],trades:[]};
export const oneSidedMarket={...marketFixture,state:'recorded',asks:[],trades:[]};

export const ledgerFixture={title:'월말 전표 및 은행 대사',accounts:[{id:'bank',label:'운영 계좌',kind:'bank'},{id:'sales',label:'매출',kind:'other'},{id:'expense',label:'운영비',kind:'other'}],entries:[
 {id:'sale',label:'상품 매출',state:'posted',lines:[{id:'sale-bank',accountId:'bank',side:'debit',amount:78000,note:'입금'},{id:'sale-income',accountId:'sales',side:'credit',amount:78000,note:'매출 기록'}]},
 {id:'expense',label:'운영비 지출',state:'posted',lines:[{id:'expense-fee',accountId:'expense',side:'debit',amount:24000,note:'비용'},{id:'expense-bank',accountId:'bank',side:'credit',amount:24000,note:'출금'}]},
 {id:'unmatched',label:'미대사 입금',state:'posted',lines:[{id:'unmatched-bank',accountId:'bank',side:'debit',amount:12000,note:'입금 기록'},{id:'unmatched-sales',accountId:'sales',side:'credit',amount:12000,note:'매출 기록'}]},
 {id:'adjustment',label:'반올림 조정 초안',state:'draft',lines:[{id:'draft-cost',accountId:'expense',side:'debit',amount:1001,note:'비용 초안'},{id:'draft-bank',accountId:'bank',side:'credit',amount:1000,note:'출금 초안'}]}
 ],statement:[{id:'bank-a',accountId:'bank',label:'은행 입금 기록',amount:78000},{id:'bank-b',accountId:'bank',label:'은행 출금 기록',amount:-23999},{id:'bank-c',accountId:'bank',label:'원장 미연결 입금',amount:5000}],matches:[{lineId:'sale-bank',statementId:'bank-a'},{lineId:'expense-bank',statementId:'bank-b'}]};
export const emptyLedger={...ledgerFixture,entries:[],statement:[],matches:[]};

/** @type {Array<[string, 'commerce'|'fulfillment'|'market-depth'|'ledger', string, string, object]>} */
const cases=[
 ['product','commerce','상품 옵션·장바구니','옵션별 가격·재고와 로컬 장바구니',commerceFixture],
 ['empty-cart','commerce','빈 장바구니','주문 전 빈 상태와 배송비',emptyCommerce],
 ['partial-order','fulfillment','부분 배송·반품','품목별 배송 및 환불 기록',partialOrder],
 ['unshipped','fulfillment','배송 전 주문','미배정 수량 및 빈 배송 기록',unshippedOrder],
 ['market','market-depth','호가·체결','지연된 합성 시장 기록',marketFixture],
 ['market-missing','market-depth','시장 기록 없음','호가 및 체결 미수집',unavailableMarket],
 ['market-one-side','market-depth','한쪽 호가','스프레드 기록 없음',oneSidedMarket],
 ['ledger','ledger','회계 원장·대사','전표 불균형과 은행 거래 차이',ledgerFixture],
 ['empty-ledger','ledger','빈 원장','기록 없는 전표와 대사',emptyLedger]
];
export const TRADE_PRESETS=Object.freeze(cases.map(([id,kind,label,description])=>Object.freeze({id,kind,label,description})));
export function tradePresetInput(id){const p=cases.find(x=>x[0]===id);return p?{kind:p[1],input:JSON.parse(JSON.stringify(p[4]))}:null;}
