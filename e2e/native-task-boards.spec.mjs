import {test,expect} from '@playwright/test';import {assembleNativeStudy} from '../src/service/index.mjs';import {NATIVE_TASK_BOARDS,taskBoardRequest} from '../tests/fixtures/native-task-boards.mjs';
const root=(page,id)=>page.locator('[data-native-control="'+id+'"],[data-native-motion="'+id+'"],[data-native-creative="'+id+'"]');
async function exercise(page,item){
 const r=root(page,item.preset),c=item.content;await expect(r).toBeVisible();
 switch(item.preset){
 case 'cascade-select':{const parent=r.locator('[data-nc-parent]'),child=r.locator('[data-nc-child]'),g=c.groups[1],o=g.options.find(o=>!o.disabled);await parent.selectOption(g.id);await expect(child).toHaveValue('');await child.selectOption(o.id);return async()=>{await expect(child).toHaveValue(o.id);await expect(r.locator('output')).toHaveText(g.label+' / '+o.label);};}
 case 'inline-edit':{const value=c.value+' reviewed';await r.getByRole('button',{name:'Edit label'}).click();const input=r.getByRole('textbox');await input.fill(value);await input.press('Enter');return async()=>expect(r.locator('[data-nc-display]')).toHaveText(value);}
 case 'angle-slider':{await r.getByRole('slider').press('End');return async()=>expect(r.getByRole('spinbutton')).toHaveValue('359');}
 case 'transition-panel':{const tabs=r.getByRole('tab');await tabs.first().focus();await tabs.first().press('ArrowRight');return async()=>{await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');await expect(r.getByRole('tabpanel')).toContainText(c.panels[1].body);};}
 case 'text-morph':case 'text-scramble':{await r.getByRole('button',{name:'Switch label'}).click();return async()=>{await expect(r.locator('[data-nm-live]')).toHaveText(c.labels[1]);await expect(r.locator('.nm-final')).toHaveText(c.labels[1]);await expect(r.locator('.nm-final')).toBeVisible();};}
 case 'tilt-card':{const b=r.getByRole('button',{name:'Enable tilt'});await b.click();return async()=>expect(b).toHaveAttribute('aria-pressed','true');}
 case 'image-crop':{const field=r.getByLabel('Width (px)',{exact:true});await field.fill('100');await field.press('Tab');return async()=>expect(r.locator('[data-ncr-preview]')).toHaveAttribute('width','100');}
 case 'signature-pad':{const canvas=r.locator('canvas');await canvas.focus();await canvas.press('Space');await canvas.press('ArrowRight');await canvas.press('Space');return async()=>expect(r.locator('output')).toHaveText((c.strokes.length+1)+' / 24 strokes');}
 default:throw Error('Unknown task material: '+item.preset);
 }
}
for(const recipe of NATIVE_TASK_BOARDS)for(const mode of ['light','dark'])for(const width of [390,1280])test('native task board '+recipe.id+' '+mode+' '+width,async({page})=>{
 const a=assembleNativeStudy(taskBoardRequest(recipe,mode));expect(a.ok,JSON.stringify(a.errors)).toBe(true);
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',route=>{requests.push(route.request().url());return route.abort();});
 await page.setViewportSize({width,height:900});await page.emulateMedia({reducedMotion:'reduce'});await page.setContent(a.value.standalone);
 const checks=[];for(const item of recipe.items)checks.push(await exercise(page,item));for(const check of checks)await check();
 for(const purpose of recipe.registered)await expect(page.locator('[data-purpose="'+purpose.slice(8)+'"]')).toBeAttached();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);expect(errors).toEqual([]);expect(requests).toEqual([]);
});
