import {test,expect} from '@playwright/test';
import {assembleVisualStudy} from '@winterholic/design-system-static-kit/service';
test('compare two actual Core previews, preserve selection and export exact bytes',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'시각 언어 비교 연구'}).click();
 await expect(page.getByTestId('visual-study-result')).toContainText('범주');
 for(const i of [0,1]){const side=page.getByTestId('visual-study-side-'+i);await side.scrollIntoViewIfNeeded();await expect(side.frameLocator('iframe').locator('[data-purpose]')).toHaveCount(6);
 const href=await side.getByRole('link',{name:'재생 JSON'}).getAttribute('href'),html=await side.getByRole('link',{name:'HTML',exact:true}).getAttribute('href');
 const e=await request.get(href),h=await request.get(html),r=assembleVisualStudy(await e.json());expect(e.ok()&&h.ok()&&r.ok).toBe(true);expect(await h.text()).toBe(r.value.standalone);}
 for(const width of [320,360,390]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);const select=page.getByLabel('왼쪽 시각 언어');expect((await select.boundingBox()).x+(await select.boundingBox()).width).toBeLessThanOrEqual(width+1);}
 await page.setViewportSize({width:1280,height:900});
 await page.getByLabel('오른쪽 시각 언어').selectOption('family:study-terminal');await page.getByLabel('색 모드').selectOption('dark');await page.getByRole('button',{name:'비교 적용'}).click();await expect(page).toHaveURL(/study-terminal/);await expect(page.getByTestId('visual-study-side-1')).toContainText('Terminal Rail');
 expect((await request.get('/platform/visual-study?visual=family:quiet&css=bad')).status()).toBe(400);
});

test('comparison device-only Apply retains both documents and avoids server requests',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/studio/visual-study');
 const frames=[0,1].map(i=>page.getByTestId('visual-study-side-'+i).locator('iframe'));
 for(const [i,frame] of frames.entries()){
  await page.getByTestId('visual-study-side-'+i).scrollIntoViewIfNeeded();
  await expect(frame).toBeVisible();
  await frame.evaluate(el=>{el.dataset.identity='retained';});
 }
 const sources=await Promise.all(frames.map(frame=>frame.getAttribute('src')));
 const requests=[];const listener=r=>{if(new URL(r.url()).pathname.startsWith('/platform/')||r.url().includes('_rsc=')||r.isNavigationRequest())requests.push(r.url());};
 page.on('request',listener);
 try{
  for(const device of ['390','1280','390']){
   await page.getByLabel('미리보기 폭').selectOption(device);
   await page.getByRole('button',{name:'비교 적용'}).click();
   await expect(page).toHaveURL(url=>url.searchParams.get('device')===device);
   for(const [i,frame] of frames.entries()){
    await expect(frame).toHaveAttribute('data-identity','retained');
    await expect(frame).toHaveAttribute('src',sources[i]);
    await expect(frame).toHaveCSS('width',device+'px');
   }
  }
  expect(requests).toEqual([]);
 }finally{page.off('request',listener);}
 await page.getByLabel('색 모드').selectOption('dark');
 await page.getByRole('button',{name:'비교 적용'}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('mode')==='dark'&&url.searchParams.get('device')==='390');
 for(const [i,frame] of frames.entries()){await expect(frame).not.toHaveAttribute('src',sources[i]);await expect(frame).toHaveCSS('width','390px');}
});
test('legacy workspace mode and scenario changes preserve the presentation device',async({page})=>{
 await page.goto('/studio/workspaces?scenario=timeout&mode=light&device=390');
 await page.getByRole('link',{name:'다크',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('mode')==='dark'&&url.searchParams.get('device')==='390');
 await page.getByRole('link',{name:'응답 성공',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('scenario')==='success'&&url.searchParams.get('device')==='390');
 await expect(page.getByTestId('workspace-result').locator('img')).toHaveAttribute('width','390');
});
