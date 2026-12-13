import {test,expect} from '@playwright/test';import {assembleExternalStudy} from '../src/service/external-study.mjs';
test('interactive gesture uses native keyboard drag control, release and direction',async({page})=>{
 const r=assembleExternalStudy({version:1,preset:'gesture',mode:'light'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.emulateMedia({reducedMotion:'reduce'});await page.setContent(r.value.standalone);
 const slider=page.getByRole('slider',{name:'Drag distance (px)'}),out=page.locator('#ext-resistance');const initial=await out.textContent();
 await slider.focus();await page.keyboard.press('ArrowRight');expect(await out.textContent()).not.toBe(initial);
 await page.getByRole('button',{name:'Right',exact:true}).click();await expect(page.locator('#ext-sector')).toHaveText('Sector 2');
 await page.getByRole('button',{name:'Release spring'}).click();await expect(slider).toHaveValue('0');await expect(out).toHaveText('0 px');expect(await page.locator('#ext-gesture-handle').evaluate(e=>e.getAnimations().length)).toBe(0);
});
