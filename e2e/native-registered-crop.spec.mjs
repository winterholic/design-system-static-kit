import {test,expect} from '@playwright/test';
import {assembleNativeStudy} from '../src/service/index.mjs';
for(const mode of ['light','dark'])for(const width of [390,1280])for(const crop of [{x:40,y:24,width:240,height:144},{x:80,y:40,width:160,height:100}])test('registered crop '+mode+' '+width+' '+crop.width,async({page},info)=>{
 await page.setViewportSize({width,height:844});await page.emulateMedia({colorScheme:mode});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>{requests.push(r.request().url());return r.abort();});
 const r=assembleNativeStudy({version:1,preset:'image-crop',mode,content:{basis:'registered',crop}});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setContent(r.value.standalone);
 const root=page.locator('[data-ncr-registered]'),figure=page.locator('[data-purpose="media.figure-caption"] figure'),image=figure.locator('img'),caption=figure.locator('.pf-caption-text'),input=root.getByLabel('Width (px)');
 await expect(root).toHaveAttribute('data-ncr-figure-ready','');await expect(image).toHaveAttribute('src',/^data:image\/png;/);await expect(root.locator('[data-ncr-preview]')).toBeHidden();await expect(caption).toHaveText(crop.width+' × '+crop.height+' px at '+crop.x+', '+crop.y);
 const before=await image.getAttribute('src');await input.fill('64');await input.press('Tab');await expect(caption).toHaveText('64 × '+crop.height+' px at '+crop.x+', '+crop.y);await expect(image).not.toHaveAttribute('src',before);
 const next=await image.getAttribute('src');await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});await expect(image).toHaveAttribute('src',next);
 await root.getByRole('button',{name:'Reset crop'}).click();await expect(caption).toHaveText(crop.width+' × '+crop.height+' px at '+crop.x+', '+crop.y);await expect(image).toHaveAttribute('src',before);
 const download=page.waitForEvent('download');await root.getByRole('button',{name:'Download cropped PNG'}).click();expect((await download).suggestedFilename()).toBe('synthetic-crop.png');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);expect(errors).toEqual([]);expect(requests).toEqual([]);await figure.scrollIntoViewIfNeeded();await info.attach('registered-crop',{body:await page.screenshot(),contentType:'image/png'});
});
