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

test('registered crop suspends edits and export, restores committed crop without duplicate handlers',async({page})=>{
 const r=assembleNativeStudy({version:1,preset:'image-crop',mode:'light',content:{basis:'registered',crop:{x:40,y:24,width:240,height:144}}});expect(r.ok).toBe(true);await page.setContent(r.value.standalone);
 const root=page.locator('[data-ncr-registered]'),input=root.getByLabel('Width (px)'),caption=page.locator('.pf-caption-text'),out=root.locator('output'),download=root.getByRole('button',{name:'Download cropped PNG'});
 await input.fill('64');await input.press('Tab');await expect(caption).toHaveText('64 × 144 px at 40, 24');
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await input.fill('80');await input.press('Tab');await expect(out).toHaveText('64 × 144 px at 40, 24');await expect(caption).toHaveText('64 × 144 px at 40, 24');
 await page.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});await expect(input).toHaveValue('64');
 await input.fill('96');await input.press('Tab');await expect(caption).toHaveText('96 × 144 px at 40, 24');
 const pending=page.waitForEvent('download');await download.click();expect((await pending).suggestedFilename()).toBe('synthetic-crop.png');
});
test('signature drawing releases active pointer and keeps existing strokes on page restoration',async({page})=>{
 const r=assembleNativeStudy({version:1,preset:'signature-pad',mode:'light',content:{strokes:[]}});expect(r.ok).toBe(true);await page.setContent(r.value.standalone);
 const root=page.locator('[data-ncr-signature]'),canvas=root.locator('canvas'),data=root.getByRole('textbox',{name:'Local stroke data'}),out=root.locator('output');
 const b=await canvas.boundingBox();await page.mouse.move(b.x+b.width*.3,b.y+b.height*.3);await page.mouse.down();await expect(out).toHaveText('1 / 24 strokes');const saved=await data.inputValue();
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await page.mouse.move(b.x+b.width*.7,b.y+b.height*.7);await page.mouse.up();await expect(data).toHaveValue(saved);
 await page.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});await canvas.focus();await canvas.press('Space');await canvas.press('ArrowRight');await canvas.press('Space');await expect(out).toHaveText('2 / 24 strokes');
 await root.getByRole('button',{name:'Undo stroke'}).click();await expect(data).toHaveValue(saved);
});
test('creative export cancels a pending canvas callback on pagehide and revokes active object URLs',async({page})=>{
 // Hold the browser callback to simulate export completing after the page is suspended.
 await page.evaluate(()=>{window.testCallbacks=[];HTMLCanvasElement.prototype.toBlob=function(cb){window.testCallbacks.push(cb);};window.testCreated=[];window.testRevoked=[];URL.createObjectURL=()=>{const url='blob:fixture-'+window.testCreated.length;window.testCreated.push(url);return url;};URL.revokeObjectURL=url=>window.testRevoked.push(url);HTMLAnchorElement.prototype.click=function(){};});
 const r=assembleNativeStudy({version:1,preset:'image-crop',mode:'light'});expect(r.ok).toBe(true);await page.setContent(r.value.standalone);
 const button=page.getByRole('button',{name:'Download cropped PNG'});await button.click();await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.testCallbacks.shift()(new Blob(['png'],{type:'image/png'}));});expect(await page.evaluate(()=>window.testCreated)).toEqual([]);
 await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await button.click();await page.evaluate(()=>window.testCallbacks.shift()(new Blob(['png'],{type:'image/png'})));expect(await page.evaluate(()=>window.testCreated)).toEqual(['blob:fixture-0']);
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));expect(await page.evaluate(()=>window.testRevoked)).toEqual(['blob:fixture-0']);
});
