import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPivot,renderPivotCandidate,PIVOT_CANDIDATE_CSS} from '../src/platform/families/pivot-matrix-candidate.mjs';
const fixture = {
  "title": "센터별 월간 재고 조정",
  "rowLabel": "센터",
  "columnLabel": "월",
  "measure": "조정 수량",
  "unit": "개",
  "rows": [
    {
      "id": "west",
      "label": "서부 센터"
    },
    {
      "id": "east",
      "label": "동부 센터"
    }
  ],
  "columns": [
    {
      "id": "nov",
      "label": "11월"
    },
    {
      "id": "dec",
      "label": "12월"
    },
    {
      "id": "jan",
      "label": "1월"
    }
  ],
  "records": [
    {
      "id": "a",
      "row": "west",
      "column": "nov",
      "value": 12
    },
    {
      "id": "b",
      "row": "west",
      "column": "nov",
      "value": -2
    },
    {
      "id": "c",
      "row": "west",
      "column": "dec",
      "value": 0
    },
    {
      "id": "d",
      "row": "east",
      "column": "nov",
      "value": null
    },
    {
      "id": "e",
      "row": "east",
      "column": "dec",
      "value": 5
    },
    {
      "id": "f",
      "row": "east",
      "column": "dec",
      "value": null
    }
  ]
};
test('aggregate records, preserve declared order, distinguish zero, unknown and absent',()=>{
 const d=buildPivot(fixture);
 assert.deepEqual(d.values[0].map(x=>x.value),[10,0,null]);
 assert.deepEqual(d.values[1].map(x=>x.value),[null,5,null]);
 assert.deepEqual(d.values[1][0],{value:null,observed:0,unknown:1,missing:0});
 assert.deepEqual(d.values[0][2],{value:null,observed:0,unknown:0,missing:1});
 assert.deepEqual(d.total,{value:15,observed:4,unknown:2,missing:2});
 assert.deepEqual(d.rowTotals.map(x=>x.value),[10,5]);
 assert.deepEqual(d.columnTotals.map(x=>x.value),[10,5,null]);
 assert.deepEqual(d,buildPivot({...fixture,records:[...fixture.records].reverse()}));
});
test('empty or all-null observations do not invent zero totals',()=>{
 const empty=buildPivot({...fixture,records:[]});
 assert.deepEqual(empty.total,{value:null,observed:0,unknown:0,missing:6});
 const unknown=buildPivot({...fixture,records:[fixture.records[3]]});
 assert.equal(unknown.total.value,null); assert.equal(unknown.total.unknown,1);
});
test('reject invalid keys, members, record ids, units and values',()=>{
 const inputs=[{...fixture,extra:true},{...fixture,unit:''},{...fixture,rows:[fixture.rows[0],fixture.rows[0]]},{...fixture,columns:[]},{...fixture,records:[...fixture.records,fixture.records[0]]},...['not-number',1.2,Infinity,NaN,1000000001].map(value=>({...fixture,records:[{...fixture.records[0],value}]})),{...fixture,records:[{...fixture.records[0],row:'other'}]},{...fixture,records:[{...fixture.records[0],column:'other'}]},{...fixture,records:[{...fixture.records[0],unit:'USD'}]}];
 for(const x of inputs)assert.throws(()=>buildPivot(x),TypeError);
});
test('native table, explicit missing and partial labels, deterministic escaped markup',()=>{
 const hostile={...fixture,title:'<img src=x onerror=alert(1)>',rows:[{...fixture.rows[0],label:'<script>x</script>'},fixture.rows[1]]};
 const html=renderPivotCandidate(hostile);
 assert.equal(html,renderPivotCandidate(structuredClone(hostile)));
 assert.doesNotMatch(html,/<(?:img|script)\b/);
 assert.match(html,/&lt;script&gt;x&lt;\/script&gt;/);
 for(const state of ['ready','missing','unknown','partial'])assert.match(html,new RegExp('data-pivot-state="'+state+'"'));
 assert.match(html,/<caption>/);assert.match(html,/<tfoot>/);assert.match(html,/scope="row"/);assert.match(html,/scope="col"/);assert.match(html,/tabindex="0"/);
 assert.match(html,/기록 없음/);assert.match(html,/미측정/);assert.match(html,/관측 합계/);
 assert.throws(()=>renderPivotCandidate(fixture,'bad"'),TypeError);
 assert.match(PIVOT_CANDIDATE_CSS,/position:sticky/);
});
test('second domain: signed inventory adjustments share the same aggregation contract as BI monthly comparisons',()=>{
 const d=buildPivot({...fixture,title:'매출 차이',rowLabel:'제품군',measure:'예산 대비 차이',unit:'원',records:[{...fixture.records[0],value:-1000000},{...fixture.records[1],value:1000000}]});
 assert.equal(d.total.value,0);assert.equal(d.total.observed,2);
 assert.equal(d.total.missing,5);
});
