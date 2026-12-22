import {test,expect} from '@playwright/test';
import {assembleComponents} from '../src/service/index.mjs';
const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const content={title:'Services',columns:[{id:'name',label:'Name'},{id:'value',label:'Value'}],rows:[{id:'a',name:'API Alpha',value:4},{id:'b',name:'Worker',value:2},{id:'c',name:'API Gamma',value:9}],selection:true};
const item=(id,selected)=>({purpose:'purpose:table.filterable',id,visual:'family:quiet',content:{...content,selected}});
for(const mode of ['light','dark'])test('visible selection, filtering, keyboard and sort coexist '+mode,async({page})=>{
 const r=assembleComponents({...config,mode,items:[item('first',['b']),item('second',[])]});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:390,height:900});await page.setContent(r.value.standalone);
 const a=page.locator('[data-kit-table-selection]').nth(0),b=page.locator('[data-kit-table-selection]').nth(1),search=a.getByRole('searchbox'),head=a.getByRole('checkbox',{name:'표시된 행 선택'}),alpha=a.getByRole('checkbox',{name:'API Alpha 선택'}),gamma=a.getByRole('checkbox',{name:'API Gamma 선택'});
 await expect(head).toHaveJSProperty('indeterminate',true);await search.fill('API');await expect(a.locator('[data-selection-summary]')).toHaveText('2개 행 · 1개 선택 (숨김 1개)');
 await head.check();await expect(alpha).toBeChecked();await expect(gamma).toBeChecked();await expect(b.locator('[data-select-row]:checked')).toHaveCount(0);
 await head.uncheck();await expect(alpha).not.toBeChecked();await expect(gamma).not.toBeChecked();await expect(a.locator('[data-select-row="b"]')).toBeChecked();
 await alpha.press('End');await expect(gamma).toBeFocused();await gamma.press('Space');await expect(head).toHaveJSProperty('indeterminate',true);
 await a.getByRole('button',{name:'Value',exact:true}).click();await expect(gamma).toBeChecked();
 await search.fill('no match');await expect(head).toBeDisabled();await expect(a.locator('[data-selection-empty]')).toBeVisible();
 await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});
 await a.getByRole('button',{name:'선택 해제'}).click();await expect(search).toBeFocused();await search.fill('');await expect(a.locator('[data-select-row]:checked')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
