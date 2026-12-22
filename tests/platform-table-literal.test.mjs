import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assembleComponents} from '../src/service/index.mjs';
import {tableAnalytic,tableBusiness,tableDense} from '../src/platform/families/table.mjs';
import {tableFilterable,tableExpandable,tableGrouped,tableLogViewer} from '../src/platform/families/data-display.mjs';
import {escapeHTML} from '../src/escape-html.mjs';

const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const literal="$& $1 $$ $' $"+String.fromCharCode(96)+' <b>literal</b>';
for(const mode of ['light','dark'])test('table accessible labels and totals preserve literal text '+mode,()=>{
 for(const family of [tableAnalytic,tableBusiness,tableDense,tableFilterable,tableExpandable,tableGrouped,tableLogViewer]){
  const example=family.example;
  const content={...example.content,title:literal,...(family===tableAnalytic?{totalLabel:literal}:{})};
  const request={...config,mode,items:[{purpose:family.id,id:'literal-table',visual:'family:quiet',variant:example.variant,props:example.props,content}]};
  const r=assembleComponents(request);assert.ok(r.ok,JSON.stringify(r.errors));
  const html=r.value.html;
  assert.ok(html.includes('aria-label="'+escapeHTML(literal)+'"'),family.id);
  if(family===tableAnalytic){
   assert.equal((html.match(/<tfoot>/g)||[]).length,1);
   assert.ok(html.includes('>'+escapeHTML(literal)+'</th>'));
  }
  assert.equal(assembleComponents(request).value.standalone,r.value.standalone);
 }
});
