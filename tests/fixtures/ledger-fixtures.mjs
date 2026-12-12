export const ledgerFixture={title:'월말 전표 및 은행 대사',accounts:[{id:'bank',label:'운영 계좌',kind:'bank'},{id:'sales',label:'매출',kind:'other'},{id:'expense',label:'운영비',kind:'other'}],entries:[
 {id:'sale',label:'상품 매출',state:'posted',lines:[{id:'sale-bank',accountId:'bank',side:'debit',amount:78000,note:'입금'},{id:'sale-income',accountId:'sales',side:'credit',amount:78000,note:'매출 기록'}]},
 {id:'expense',label:'운영비 지출',state:'posted',lines:[{id:'expense-fee',accountId:'expense',side:'debit',amount:24000,note:'비용'},{id:'expense-bank',accountId:'bank',side:'credit',amount:24000,note:'출금'}]},
 {id:'unmatched',label:'미대사 입금',state:'posted',lines:[{id:'unmatched-bank',accountId:'bank',side:'debit',amount:12000,note:'입금 기록'},{id:'unmatched-sales',accountId:'sales',side:'credit',amount:12000,note:'매출 기록'}]},
 {id:'adjustment',label:'반올림 조정 초안',state:'draft',lines:[{id:'draft-cost',accountId:'expense',side:'debit',amount:1001,note:'비용 초안'},{id:'draft-bank',accountId:'bank',side:'credit',amount:1000,note:'출금 초안'}]}
 ],statement:[{id:'bank-a',accountId:'bank',label:'은행 입금 기록',amount:78000},{id:'bank-b',accountId:'bank',label:'은행 출금 기록',amount:-23999},{id:'bank-c',accountId:'bank',label:'원장 미연결 입금',amount:5000}],matches:[{lineId:'sale-bank',statementId:'bank-a'},{lineId:'expense-bank',statementId:'bank-b'}]};
export const emptyLedger={...ledgerFixture,entries:[],statement:[],matches:[]};
