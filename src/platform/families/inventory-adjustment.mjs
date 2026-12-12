// EXP-01E: purpose-specific stock quantity adjustment. No remote writes.
import {definePurposeFamily} from './kit.mjs';
import {integer,normalizeInventory,renderInventoryCandidate,attachInventoryCandidate,INVENTORY_CANDIDATE_CSS} from './inventory-grid-candidate.mjs';
const TABLE='base-component:data-table';
export const INVENTORY_PURPOSE='purpose:table.inventory-adjustment';
export const inventoryAdjustment=definePurposeFamily({
 id:INVENTORY_PURPOSE, group:'table',label:'재고 수량 조정',
 purpose:'품목의 가용 수량 안에서 조정 수량을 행별로 입력하고 검증·적용·취소하는 로컬 견본. 고정 식별 열과 읽기 전용 행을 지원한다.',
 contexts:['listing','dashboard','data','admin'],bases:[TABLE],children:[TABLE],
 entry:{module:'src/platform/families/inventory-adjustment.mjs',export:'renderInventoryAdjustment'},
 variants:{},props:{state:['ready','empty']},defaults:{state:'ready'},
 content:{title:{required:true,type:'string'},rows:{required:true,type:'array<{id,sku,name,location,available,quantity,locked?,issue?}>'}},
 states:['ready','empty','editing','invalid','locked','locally-changed'],
 interactions:[{on:'편집·Enter·Escape·적용·취소',behavior:'수량 유효성 검사, 로컬 반영과 포커스 복구. 외부 저장 없음',runtime:'attachInventoryCandidate'}],
 responsive:{strategy:'container',breakpoints:['640px'],behavior:'식별 열과 머리글을 고정하고 표 자체만 가로·세로 스크롤한다.'},
 a11y:{role:'native table in labelled region',keyboard:'Tab으로 편집 버튼과 수량 입력, Enter 적용, Escape 취소',conditions:['품목별 입력 및 작업 이름','오류와 변경 수의 텍스트 안내','읽기 전용 행 편집 불가']},
 pairs:[['--kit-text','--kit-surface',7,'table values'],['--kit-muted','--kit-surface',4.5,'descriptions'],['--kit-text','--kit-sunken',4.5,'table headers'],['--kit-danger','--kit-surface',4.5,'validation text'],['--kit-onAction','--kit-action',4.5,'apply'],['--kit-focus','--kit-surface',3,'keyboard focus']],
 parents:['slot:main'],
 example:{variant:{},props:{state:'ready'},content:{title:'센터 재고 조정',rows:[{id:'a',sku:'RM-4812',name:'스테인리스 체결 부품',location:'인천 A-12',available:120,quantity:18},{id:'b',sku:'RM-4813',name:'정밀 가공 하우징',location:'평택 B-09',available:8,quantity:3,issue:'부분 실패 · 재검토 필요'},{id:'c',sku:'RM-4820',name:'검수 대기 소재',location:'인천 Q-04',available:50,quantity:0,locked:true}]}},
 render:renderInventoryAdjustment,
 css:INVENTORY_CANDIDATE_CSS+`
 .pf-table-inventory-adjustment .inv-candidate{border:var(--pf-border);padding:var(--pf-pad);gap:var(--pf-gap)}
 .pf-table-inventory-adjustment .inv-head h2{font-weight:var(--pf-title-weight)}
 .pf-table-inventory-adjustment .inv-scroll{border:var(--pf-border);border-radius:var(--kit-radius)}
 .pf-table-inventory-adjustment .inv-scroll th,.pf-table-inventory-adjustment .inv-scroll td{padding-block:var(--pf-cell-pad)}
 .pf-table-inventory-adjustment .inv-scroll thead th{border-bottom:var(--pf-rule);letter-spacing:var(--pf-label-track)}
 .pf-table-inventory-adjustment .inv-candidate :is(button,input,.inv-scroll):focus-visible{outline-width:var(--pf-focus-w);outline-offset:var(--pf-focus-off)}
 `
});
export function renderInventoryAdjustment(ctx){
 const data=normalizeInventory(ctx.content);
 if((ctx.props.state==='empty')!==(!data.rows.length))throw new TypeError('Inventory state must match rows');
 // Resolve the real table member before using its visual context. The editable
 // native cell structure is purpose-specific, not the read-only base table.
 ctx.resolve(TABLE,{state:ctx.props.state,sortable:false,selectable:false,responsive:'scroll'});
 return renderInventoryCandidate(ctx.content,ctx.id);
}
export const inventoryRuntimeFor=ids=>ids.includes(INVENTORY_PURPOSE)?`;(function(){${integer.toString()};${attachInventoryCandidate.toString()};document.querySelectorAll('[data-inv-root]').forEach(root=>{if(root.closest('[data-purpose]')?.dataset.purpose==='table.inventory-adjustment')attachInventoryCandidate(root)});})();`:'';
