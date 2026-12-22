import {test,expect} from '@playwright/test';
import {assembleDesign} from '../src/service/index.mjs';
import {attachWorkspaceSplit,attachWorkspaceTabs,WORKSPACE_LAYOUT_CSS} from '../src/platform/families/workspace-layout-runtime.mjs';
test('shared split applies to actual API inspector composition; scoped tab instances do not collide',async({page})=>{
 const r=assembleDesign({purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,content:{title:'API 관측',kpis:[{label:'상태',value:'200'},{label:'요청',value:'1'},{label:'응답',value:'1'},{label:'오류',value:'0'}]},components:[
 {purpose:'purpose:table.inspector',slot:'insights',id:'request',content:{title:'요청',items:[{key:'method',value:'GET'}]}},
 {purpose:'purpose:table.inspector',slot:'insights',id:'response',content:{title:'응답',items:[{key:'status',value:'200'}]}}
 ]},{include:['standalone']});
 expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:1440,height:900});
 const html=r.value.candidates[0].value.standalone.replace('</style>',()=>WORKSPACE_LAYOUT_CSS+'</style>').replace('</body>',()=>'<script>('+attachWorkspaceSplit.toString()+')(document.querySelector(\'[data-purpose="table.inspector"]\').parentElement,{label:"요청 패널 너비",min:30,max:60,initial:50,step:5});</script></body>');
 await page.setContent(html);
 const slider=page.getByRole('slider',{name:'요청 패널 너비'}),panel=page.locator('[data-purpose="table.inspector"]').first();
 const width=(await panel.boundingBox()).width;await slider.focus();await slider.press('Home');await expect(slider).toHaveValue('30');expect((await panel.boundingBox()).width).toBeLessThan(width);
 await page.setViewportSize({width:390,height:900});await expect(slider).toBeHidden();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await page.setContent('<div id="one"><p>A</p><p>B</p></div><div id="two"><p>C</p><p>D</p></div>');
 await page.evaluate(({source})=>{const attach=(0,eval)('('+source+')');for(const id of ['one','two']){const host=document.getElementById(id);attach(host,{id,label:id,initial:'a',items:[{id:'a',label:'First',panel:host.children[0]},{id:'b',label:'Second',panel:host.children[1]}]})}},{source:attachWorkspaceTabs.toString()});
 const one=page.getByRole('tablist',{name:'one'}),two=page.getByRole('tablist',{name:'two'});
 await one.getByRole('tab',{name:'First'}).focus();await page.keyboard.press('End');
 await expect(one.getByRole('tab',{name:'Second'})).toHaveAttribute('aria-selected','true');await expect(two.getByRole('tab',{name:'First'})).toHaveAttribute('aria-selected','true');
});

test('split responds to the available panel width rather than the browser viewport and retains chosen ratio',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.setContent('<style>'+WORKSPACE_LAYOUT_CSS+'</style><div id="host" style="width:420px"><div id="split" style="display:grid;gap:12px"><div style="grid-column:span 2">Request</div><div>Response</div></div></div>');
 await page.evaluate(source=>{const attach=(0,eval)('('+source+')');attach(document.getElementById('split'));},attachWorkspaceSplit.toString());
 const grid=page.locator('#split'),slider=page.getByRole('slider');
 await expect(grid).toHaveAttribute('data-workspace-stacked','true');await expect(slider).toBeHidden();
 const first=grid.locator(':scope > div').first(),last=grid.locator(':scope > div').last();
 expect((await last.boundingBox()).y).toBeGreaterThan((await first.boundingBox()).y);
 await page.locator('#host').evaluate(e=>e.style.width='900px');
 await expect(grid).toHaveAttribute('data-workspace-stacked','false');await expect(slider).toBeVisible();await slider.focus();await slider.press('End');await expect(slider).toHaveValue('42');
 await page.locator('#host').evaluate(e=>e.style.width='420px');await expect(slider).toBeHidden();
 await page.locator('#host').evaluate(e=>e.style.width='900px');await expect(slider).toBeVisible();await expect(slider).toHaveValue('42');
 expect((await first.boundingBox()).y).toBe((await last.boundingBox()).y);
});
test('plain text tab panels are keyboard reachable and only the active panel is visible',async({page})=>{
 await page.setContent('<div id="host"><p>First content</p><p>Second content</p></div>');
 await page.evaluate(source=>{const attach=(0,eval)('('+source+')'),host=document.getElementById('host');attach(host,{id:'content',label:'Content',initial:'a',items:[{id:'a',label:'First',panel:host.children[0]},{id:'b',label:'Second',panel:host.children[1]}]});},attachWorkspaceTabs.toString());
 await page.getByRole('tab',{name:'First'}).focus();await page.keyboard.press('Tab');await expect(page.getByRole('tabpanel',{name:'First'})).toBeFocused();
 await expect(page.locator('#content-panel-b')).toBeHidden();
});
