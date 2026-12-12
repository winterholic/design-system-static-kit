export const commerceFixture={title:'의류 상품 옵션 및 장바구니',product:'코튼 워크 재킷',colors:[{id:'navy',label:'네이비',hex:'#24344b'},{id:'sand',label:'샌드',hex:'#b8a48c'}],sizes:[{id:'s',label:'S'},{id:'m',label:'M'},{id:'l',label:'L'}],variants:[
 {id:'navy-s',colorId:'navy',sizeId:'s',price:39000,originalPrice:49000,stock:4},
 {id:'navy-m',colorId:'navy',sizeId:'m',price:39000,originalPrice:49000,stock:0},
 {id:'navy-l',colorId:'navy',sizeId:'l',price:42000,originalPrice:49000,stock:2},
 {id:'sand-s',colorId:'sand',sizeId:'s',price:39000,originalPrice:49000,stock:3},
 {id:'sand-m',colorId:'sand',sizeId:'m',price:41000,originalPrice:49000,stock:5}
 ],shipping:{fee:3000,freeAt:70000},cart:[{variantId:'navy-s',quantity:1}]};
export const emptyCommerce={...commerceFixture,cart:[]};
