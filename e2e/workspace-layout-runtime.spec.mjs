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
