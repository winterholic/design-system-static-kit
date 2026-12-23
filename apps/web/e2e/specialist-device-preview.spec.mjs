import {test,expect} from '@playwright/test';
const cases=[['agent-runs','agent'],['topology','topology'],['timeline','timeline'],['spatial','spatial'],['trade','trade'],['civic-learning','civic-learning'],['expression','expression']];
for(const [route,id] of cases)test('specialist device changes retain the same document and exports: '+route,async({page})=>{
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/studio/'+route+'?device=1280');
 const preview=page.getByTestId(id+'-preview'),frame=preview.locator('iframe');
 await preview.scrollIntoViewIfNeeded();
 await expect(preview.frameLocator('iframe').locator('body')).toBeVisible();
 const original=JSON.parse(await preview.getAttribute('data-selection'));
 const src=await frame.getAttribute('src');
 const exports=page.getByTestId(id+'-exports').locator('a');
 const hrefs=await exports.evaluateAll(a=>a.map(e=>e.getAttribute('href')));
 await frame.evaluate(el=>{el.dataset.viewportIdentity='original';});
 const requests=[];const onRequest=r=>{if(new URL(r.url()).pathname.startsWith('/platform/')||r.url().includes('_rsc='))requests.push(r.url());};page.on('request',onRequest);
 try{
  await page.getByRole('link',{name:'모바일 390',exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('device')==='390');
  await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection'))).toEqual({...original,device:390});
  await expect(frame).toHaveCSS('width','390px');
  await expect(frame).toHaveAttribute('data-viewport-identity','original');
  await expect(frame).toHaveAttribute('src',src);
  expect(await exports.evaluateAll(a=>a.map(e=>e.getAttribute('href')))).toEqual(hrefs);
  expect(requests).toEqual([]);
 }finally{page.off('request',onRequest);}
 await page.getByRole('link',{name:'다크',exact:true}).click();
 await expect.poll(async()=>JSON.parse(await preview.getAttribute('data-selection'))).toEqual({...original,mode:'dark',device:390});
 await expect(page).toHaveURL(url=>url.searchParams.get('device')==='390');
 await expect(frame).not.toHaveAttribute('src',src);
 await expect(frame).toHaveCSS('width','390px');
});
test('specialist waveform local draft survives device switches but not a new exact request',async({page})=>{
 await page.goto('/studio/expression?preset=waveform&device=1280');
 const preview=page.getByTestId('expression-preview');await preview.scrollIntoViewIfNeeded();
 const frame=preview.frameLocator('iframe'),slider=frame.getByRole('slider');
 await slider.focus();await slider.press('End');
 await expect(frame.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
 await page.getByRole('link',{name:'모바일 390',exact:true}).click();
 await expect(preview.locator('iframe')).toHaveCSS('width','390px');
 await expect(frame.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
 await page.getByRole('link',{name:'데스크톱 1280',exact:true}).click();
 await expect(preview.locator('iframe')).toHaveCSS('width','1280px');
 await expect(frame.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
});
