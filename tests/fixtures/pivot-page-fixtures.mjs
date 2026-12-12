export const inventoryComparison = {
  title:'센터별 재고 조정',rowLabel:'센터',columnLabel:'월',measure:'조정 수량',unit:'개',
  rows:[{id:'west',label:'서부 센터'},{id:'east',label:'동부 센터'}],
  columns:[{id:'nov',label:'11월'},{id:'dec',label:'12월'},{id:'jan',label:'1월'}],
  records:[{id:'a',row:'west',column:'nov',value:12},{id:'b',row:'west',column:'nov',value:-2},{id:'c',row:'west',column:'dec',value:0},{id:'d',row:'east',column:'nov',value:null},{id:'e',row:'east',column:'dec',value:5},{id:'f',row:'east',column:'dec',value:null}]
};
export const revenueComparison = {
  title:'채널별 매출 비교',rowLabel:'채널',columnLabel:'분기',measure:'순매출',unit:'원',
  rows:[{id:'direct',label:'직영몰'},{id:'partner',label:'제휴몰'}],
  columns:[{id:'q1',label:'1분기'},{id:'q2',label:'2분기'}],
  records:[{id:'a',row:'direct',column:'q1',value:2000},{id:'b',row:'direct',column:'q2',value:-1000},{id:'c',row:'partner',column:'q1',value:0},{id:'d',row:'partner',column:'q2',value:500}]
};
