import {test,expect} from '@playwright/test';
import {assembleComponents} from '../src/service/index.mjs';
const config={density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard'};
const item=(purpose,id,content)=>({purpose:'purpose:'+purpose,id,visual:'family:quiet',content});
const inline=id=>item('form.settings',id,{title:'Profile',inlineEdit:true,sections:[{title:'Profile',fields:[{type:'input',label:'Name',value:'Alice',required:true}]}]});
const tabs=id=>item('navigation.tabs',id,{title:'Review',transition:true,tabs:[{id:'one',label:'One',content:'First panel'},{id:'two',label:'Two',content:'Second panel'}]});
const card=id=>item('card.feature',id,{icon:'shield',title:'Secure workspace',body:'Local review',tilt:true});
async function render(page,items,context='dashboard',mode='light'){
 const r=assembleComponents({...config,context,typeSystem:context==='landing'?'type-system:mkt-launch':'type-system:tech-erp',mode,items});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setContent(r.value.standalone);
}
for(const mode of ['light','dark'])test('inline edit commits locally, cancels and isolates instances '+mode,async({page})=>{
 await page.setViewportSize({width:390,height:900});await render(page,[inline('first'),inline('second')],'dashboard',mode);
 const roots=page.locator('[data-kit-inline-edit]'),a=roots.nth(0),b=roots.nth(1),edit=a.getByRole('button',{name:'편집'}),field=a.getByRole('textbox',{name:'Name'});
 await edit.click();await expect(field).toBeFocused();await field.fill('');await field.press('Enter');await expect(field).toHaveAttribute('aria-invalid','true');
 await field.fill('New name');await field.press('Enter');await expect(a.locator('[data-kit-inline-value]')).toHaveText('New name');await expect(edit).toBeFocused();
 await expect(b.locator('[data-kit-inline-value]')).toHaveText('Alice');
 await edit.click();await field.fill('Draft');await field.press('Escape');await expect(a.locator('[data-kit-inline-value]')).toHaveText('New name');
 await edit.click();await field.fill('Uncommitted');await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});
 await expect(edit).toBeVisible();await edit.click();await expect(field).toHaveValue('New name');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
test('transition retains registered tab selection and honors reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});await render(page,[tabs('first'),tabs('second')]);
 const roots=page.locator('[data-kit-panel-transition]'),a=roots.nth(0),b=roots.nth(1);
 await a.getByRole('tab',{name:'Two'}).click();await expect(a.getByRole('tabpanel')).toContainText('Second panel');await expect(b.getByRole('tabpanel')).toContainText('First panel');
 await page.emulateMedia({reducedMotion:'reduce'});await a.getByRole('tab',{name:'One'}).click();await expect(a.getByRole('tabpanel')).toContainText('First panel');
 await expect(a.locator('[data-kit-panel-enter]')).toHaveCount(0);
});
test('tilt is bounded, opt-in, reset on leave and reduced motion',async({page})=>{
 await page.setViewportSize({width:1280,height:900});await page.emulateMedia({reducedMotion:'no-preference'});await render(page,[card('first'),card('second')],'landing');
 const roots=page.locator('[data-kit-tilt="true"]'),a=roots.nth(0),b=roots.nth(1);
 const box=await a.boundingBox();expect(box).not.toBeNull();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.4);
 await expect(a).toHaveAttribute('data-kit-tilt-active','');await expect(b).not.toHaveAttribute('data-kit-tilt-active','');
 const axes=await a.evaluate(el=>['--kit-tilt-x','--kit-tilt-y'].map(key=>Math.abs(parseFloat(el.style.getPropertyValue(key)))));expect(axes.every(x=>x<=3)).toBe(true);
 await page.mouse.move(0,0);await expect(a).not.toHaveAttribute('data-kit-tilt-active','');
 await page.emulateMedia({reducedMotion:'reduce'});await a.hover();await expect(a).not.toHaveAttribute('data-kit-tilt-active','');
});
