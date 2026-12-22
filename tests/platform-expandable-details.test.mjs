import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents} from '../src/service/index.mjs';
const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const rows=[{id:'one',name:'First',value:'__D3_ROW_DETAILS_0__',details:"$& $1 $$ $' $"+String.fromCharCode(96)+" <b>literal</b>"},{id:'two',name:'Second',value:'Ready',details:'__D3_ROW_DETAILS_0__'}];
for(const mode of ['light','dark'])test('expandable details are structurally valid and preserve literal input '+mode,()=>{
 const request={...config,mode,items:[{purpose:'purpose:table.expandable',id:'expanded',visual:'family:quiet',content:{title:'Records',rows}}]};
 const r=assembleComponents(request);assert.ok(r.ok,JSON.stringify(r.errors));
 const html=r.value.html;
 assert.equal((html.match(/<details data-row-expand>/g)||[]).length,2);
 assert.equal((html.match(/<td data-column="details"[^>]*><details data-row-expand>/g)||[]).length,2);
 assert.match(html,/<td data-column="value"[^>]*>__D3_ROW_DETAILS_0__<\/td>/);
 assert.ok(html.includes('$&amp; $1 $$ $&#39; $'+String.fromCharCode(96)+' &lt;b&gt;literal&lt;/b&gt;'));
 assert.ok(html.includes('>__D3_ROW_DETAILS_0__</div></details></td>'));
 assert.equal(assembleComponents(request).value.standalone,r.value.standalone);
});
