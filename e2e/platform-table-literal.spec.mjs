import {test,expect} from '@playwright/test';
import {assembleComponents} from '../src/service/index.mjs';
import {tableAnalytic} from '../src/platform/families/table.mjs';
import {tableFilterable} from '../src/platform/families/data-display.mjs';
const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const literal="$& $1 $$ $' $"+String.fromCharCode(96)+' <b>literal</b>';
for(const mode of ['light','dark'])test('table text remains literal in accessible region and summary '+mode,async({page})=>{
 const items=[tableAnalytic,tableFilterable].map((family,i)=>({purpose:family.id,id:'literal-'+i,visual:'family:quiet',variant:family.example.variant,props:family.example.props,content:{...family.example.content,title:literal+' '+i,...(i===0?{totalLabel:literal}:{})}}));
 const r=assembleComponents({...config,mode,items});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:390,height:900});await page.setContent(r.value.standalone);
 for(let i=0;i<2;i++)await expect(page.getByRole('region',{name:literal+' '+i,exact:true})).toBeVisible();
 const footer=page.locator('tfoot');await expect(footer).toHaveCount(1);
 await expect(footer.getByRole('rowheader')).toHaveText(literal);
 await expect(footer.locator('b')).toHaveCount(0);
 await page.locator('[data-table-filter]').fill('Worker');await expect(page.locator('[data-filter-count]')).toContainText('1개');
});
