import {test, expect} from '@playwright/test';
import {assembleComponents} from '../src/service/index.mjs';
import {mediaCarousel} from '../src/platform/families/info-media.mjs';

const base={context:'dashboard',mode:'light',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const assemble=items=>{
  const result=assembleComponents({...base,items});
  expect(result.ok,JSON.stringify(result.errors)).toBe(true);
  return result.value;
};
for(const layout of ['single','cards'])for(const width of [390,1280]){
  test('carousel '+layout+' '+width+'px: keyboard, repeated steps, wrapping and native scroll stay aligned',async({page})=>{
    await page.setViewportSize({width,height:900});
    const items=Array.from({length:5},(_,i)=>({...mediaCarousel.example.content.items[i%2],title:'제품 '+(i+1)}));
    const output=assemble([{purpose:mediaCarousel.id,id:'carousel-test',visual:'family:quiet',variant:{layout},props:{size:'medium'},content:{label:'제품',items}}]);
    await page.setContent(output.standalone);
    const track=page.locator('.pf-carousel-track'),counter=page.locator('.pf-carousel-counter');
    const target=async index=>track.evaluate((el,i)=>{
      const a=el.getBoundingClientRect(),b=el.children[i].getBoundingClientRect();
      return Math.abs(el.scrollLeft-Math.max(0,Math.min(el.scrollWidth-el.clientWidth,el.scrollLeft+b.left+b.width/2-a.left-el.clientLeft-el.clientWidth/2)));
    },index);
    const check=async index=>{
      await expect(counter).toHaveText((index+1)+' / 5');
      await expect.poll(()=>target(index)).toBeLessThan(2);
    };
    await track.focus();
    await page.keyboard.press('End');await check(4);
    await page.keyboard.press('ArrowRight');await check(0);
    await page.keyboard.press('ArrowLeft');await check(4);
    await page.keyboard.press('Home');await check(0);
    await page.locator('[data-carousel-next]').evaluate(b=>{b.click();b.click();b.click();});
    await check(3);
    await track.evaluate(el=>{el.scrollLeft=0;});
    await check(0);
  });
}
test('already failed avatar images recover when the shared runtime attaches',async({page})=>{
  const output=assemble([
    {purpose:'purpose:info.avatar',id:'failed-avatar',visual:'family:quiet',content:{name:'Broken avatar',initials:'BA',src:'data:image/png;base64,AAAA'}},
    {purpose:'purpose:info.avatar-group',id:'failed-group',visual:'family:quiet',content:{items:[{name:'Group avatar',initials:'GA',src:'data:image/png;base64,AAAA'}]}},
  ]);
  await page.setContent(output.html);
  const images=page.locator('.pf-avatar img'),fallbacks=page.locator('.pf-avatar-fallback');
  await expect(images).toHaveCount(2);
  await expect.poll(()=>images.evaluateAll(xs=>xs.every(x=>x.complete&&!x.naturalWidth))).toBe(true);
  await page.addScriptTag({content:output.script});
  await expect(fallbacks.nth(0)).toBeVisible();
  await expect(fallbacks.nth(1)).toBeVisible();
  await expect(images.nth(0)).toBeHidden();
  await expect(images.nth(1)).toBeHidden();
});
