import {test, expect} from '@playwright/test';
import {assembleComponents} from '../src/service/index.mjs';
import {mediaCarousel} from '../src/platform/families/info-media.mjs';

const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
function assemble(mode,items){
  const r=assembleComponents({...config,mode,items});
  expect(r.ok,JSON.stringify(r.errors)).toBe(true);
  return r.value;
}
for(const mode of ['light','dark'])for(const layout of ['single','cards']){
  test('carousel tracks actual snap position and all keyboard controls '+mode+' '+layout,async({page})=>{
    await page.setViewportSize({width:390,height:900});
    const items=Array.from({length:4},(_,i)=>({...mediaCarousel.example.content.items[i%2],title:'슬라이드 '+(i+1)}));
    const r=assemble(mode,[{purpose:mediaCarousel.id,id:'media-nav',visual:'family:quiet',variant:{layout},props:mediaCarousel.example.props,content:{label:'미디어',items}}]);
    await page.setContent(r.standalone);
    const car=page.locator('[data-carousel]'),track=car.locator('.pf-carousel-track'),counter=car.locator('.pf-carousel-counter');
    const check=async(i)=>{
      await expect(counter).toHaveText((i+1)+' / 4');
      await expect(car).toHaveAttribute('data-current-index',String(i));
      await expect.poll(()=>track.evaluate((t,index)=>{
        const a=t.getBoundingClientRect(),b=t.querySelectorAll('.pf-carousel-slide')[index].getBoundingClientRect();
        const target=Math.max(0,Math.min(t.scrollWidth-t.clientWidth,t.scrollLeft+b.left-a.left-t.clientLeft+(b.width-t.clientWidth)/2));
        return Math.abs(t.scrollLeft-target);
      },i)).toBeLessThanOrEqual(2);
    };
    await track.focus();
    await page.keyboard.press('End');await check(3);
    await page.keyboard.press('Home');await check(0);
    await page.keyboard.press('ArrowRight');await check(1);
    await car.locator('[data-carousel-next]').click();await check(2);
    await car.locator('[data-carousel-prev]').click();await check(1);
    await track.evaluate(t=>t.scrollTo({left:t.scrollWidth,behavior:'instant'}));await check(3);
    await car.locator('[data-carousel-next]').click();await check(0);
  });
}
test('avatar startup scan handles already-failed images, but leaves successful images intact',async({page})=>{
  const good=mediaCarousel.example.content.items[0].src,bad='data:image/png;base64,broken';
  const r=assemble('light',[
    {purpose:'purpose:info.avatar',visual:'family:quiet',id:'bad-avatar',content:{name:'실패',initials:'실',src:bad}},
    {purpose:'purpose:info.avatar-group',visual:'family:quiet',id:'mixed-avatars',content:{items:[{name:'실패 그룹',initials:'그',src:bad},{name:'정상',src:good}]}},
  ]);
  // Intentionally load markup before the shipped script to exercise the missed-error case.
  await page.setContent('<style>'+r.css+'</style>'+r.html);
  await expect.poll(()=>page.locator('.pf-avatar img').evaluateAll(es=>es.every(e=>e.complete))).toBe(true);
  await page.addScriptTag({content:r.script});
  const avatars=page.locator('.pf-avatar');
  for(const i of [0,1]){
    await expect(avatars.nth(i).locator('img')).toBeHidden();
    await expect(avatars.nth(i).locator('.pf-avatar-fallback')).toBeVisible();
  }
  await expect(avatars.nth(2).locator('img')).toBeVisible();
  await expect(avatars.nth(2).locator('.pf-avatar-fallback')).toBeHidden();
});
