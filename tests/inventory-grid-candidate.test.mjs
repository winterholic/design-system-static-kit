import test from 'node:test';
import assert from 'node:assert/strict';
import {integer,normalizeInventory,renderInventoryCandidate} from '../src/platform/families/inventory-grid-candidate.mjs';
const fixture={
  "title": "12월 재고 조정",
  "rows": [
    {
      "id": "a",
      "sku": "RM-4812",
      "name": "스테인리스 체결 부품 20mm",
      "location": "인천 제2센터 / A-12",
      "available": 120,
      "quantity": 18
    },
    {
      "id": "b",
      "sku": "RM-4813",
      "name": "정밀 가공 하우징",
      "location": "평택 제1센터 / B-09",
      "available": 8,
      "quantity": 3,
      "issue": "이전 요청 부분 실패 · 재검토 필요"
    },
    {
      "id": "c",
      "sku": "RM-4820",
      "name": "검수 대기 소재",
      "location": "인천 제2센터 / Q-04",
      "available": 50,
      "quantity": 0,
      "locked": true
    }
  ]
};
test('inventory grid draft input is bounded, rejects duplicate and malformed rows',()=>{
  assert.deepEqual(normalizeInventory(fixture).rows.map(r=>r.quantity),[18,3,0]);
  for(const bad of [{...fixture,rows:[fixture.rows[0],fixture.rows[0]]},{...fixture,rows:[{...fixture.rows[0],quantity:121}]},{...fixture,rows:[{...fixture.rows[0],locked:'yes'}]},{...fixture,unsafe:true}])assert.throws(()=>normalizeInventory(bad),TypeError);
  for(const raw of ['','-1','1e1','1.1',' 1','01','11'])assert.equal(integer(raw,0,10),null);
  assert.equal(integer('0',0,10),0);assert.equal(integer('10',0,10),10);
});
test('inventory grid candidate escapes content, is deterministic and exposes empty and locked states',()=>{
  const a=renderInventoryCandidate(fixture,'draft-a');
  assert.equal(a,renderInventoryCandidate(JSON.parse(JSON.stringify(fixture)),'draft-a'));
  assert.match(a,/data-inv-row="c"[^>]*data-locked/);
  assert.match(a,/data-inv-edit disabled/);
  assert.match(a,/부분 실패/);
  assert.match(renderInventoryCandidate({title:'<img src=x>',rows:[]}),/&lt;img src=x&gt;/);
  assert.match(renderInventoryCandidate({title:'빈 재고',rows:[]}),/조정할 재고가 없습니다/);
  assert.throws(()=>renderInventoryCandidate(fixture,'invalid id'),TypeError);
});
