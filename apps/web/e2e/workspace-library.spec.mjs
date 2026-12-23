import {test,expect} from '@playwright/test';
import {assembleWorkspaceBoard,assembleWorkspaceSpecimen} from '@winterholic/design-system-static-kit/service';
test('library search, preview, board selection, replay and truthful domain gaps',async({page,request})=>{
 await page.goto('/studio/library');await expect(page.getByTestId('workspace-library-list').locator('li')).toHaveCount(45);
 await expect(page.getByRole('combobox',{name:'도메인',exact:true})).toBeVisible();
 await expect(page.getByRole('combobox',{name:'표현군',exact:true})).toBeVisible();
 await page.getByLabel('도메인',{exact:true}).selectOption('D30');await page.getByRole('button',{name:'검색 적용'}).click();
 await expect(page.getByTestId('workspace-library-list').locator('li')).toHaveCount(3);
 await page.getByTestId('workspace-library-list').locator('li').first().getByRole('link',{name:'미리보기'}).click();
 const preview=page.getByTestId('workspace-library-preview');await preview.scrollIntoViewIfNeeded();await expect(preview.frameLocator('iframe').locator('body')).toBeVisible();
 const e=await request.get(await preview.getByRole('link',{name:'재생 JSON'}).getAttribute('href'));const h=await request.get(await preview.getByRole('link',{name:'HTML',exact:true}).getAttribute('href'));const r=assembleWorkspaceSpecimen(await e.json());expect(r.ok).toBe(true);expect(await h.text()).toBe(r.value.standalone);
 await page.getByRole('link',{name:'연구 결과 검토',exact:true}).click();await expect(page.getByTestId('workspace-board-items').locator('li')).toHaveCount(3);
 const b=await request.get(await page.getByRole('link',{name:'보드 재생 JSON'}).getAttribute('href'));const html=await request.get(await page.getByRole('link',{name:'보드 HTML',exact:true}).getAttribute('href'));const built=assembleWorkspaceBoard(await b.json());expect(built.ok).toBe(true);expect(await html.text()).toBe(built.value.standalone);
 const order=[built.value.envelope.items[0],built.value.envelope.items[2],built.value.envelope.items[1]];
 const move=page.getByTestId('workspace-board-items').locator('li').last().getByRole('link',{name:'위로',exact:true});
 await move.click();
 // Next Link navigation is asynchronous. Wait for both the URL and the new
 // server-rendered export link before requesting the independently replayable document.
 await expect(page).toHaveURL(url=>JSON.stringify(url.searchParams.getAll('item'))===JSON.stringify(order));
 const exportLink=page.getByRole('link',{name:'보드 재생 JSON'});
 await expect.poll(async()=>new URL(await exportLink.getAttribute('href'),page.url()).searchParams.getAll('item')).toEqual(order);
 const reordered=await request.get(await exportLink.getAttribute('href'));
 expect(reordered.ok()).toBe(true);
 expect((await reordered.json()).items).toEqual(order);
 const reorderedHtml=await request.get(await page.getByRole('link',{name:'보드 HTML',exact:true}).getAttribute('href'));
 const reorderedBuild=assembleWorkspaceBoard({ ...built.value.envelope,items:order });
 expect(reorderedBuild.ok).toBe(true);expect(await reorderedHtml.text()).toBe(reorderedBuild.value.standalone);
 await page.goto('/studio/library');await page.getByLabel('검색',{exact:true}).fill('파형');await page.getByRole('button',{name:'검색 적용'}).click();await expect(page.getByTestId('workspace-library-list').locator('li')).toHaveCount(2);
 await page.goto('/studio/library?domain=D10');await expect(page.getByTestId('workspace-library-list').locator('li')).toHaveCount(0);
 expect((await request.get('/platform/workspace-board?item=unknown&item=timeline:project')).status()).toBe(400);
});

test('readable workspace version is explicit in navigation, cache, exports and replay',async({page,request})=>{
 await page.goto('/studio/library?preview=timeline:project&item=timeline:project&item=trade:ledger');
 await page.getByRole('link',{name:'가독성 개선 견본',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('version')==='2');
 const preview=page.getByTestId('workspace-library-preview');
 const e=preview.getByRole('link',{name:'재생 JSON',exact:true});
 await expect.poll(async()=>new URL(await e.getAttribute('href'),page.url()).searchParams.get('version')).toBe('2');
 const q=await (await request.get(await e.getAttribute('href'))).json();
 expect(q.version).toBe(2);
 const r=assembleWorkspaceSpecimen(q);expect(r.ok).toBe(true);
 expect(await (await request.get(await preview.getByRole('link',{name:'HTML',exact:true}).getAttribute('href'))).text()).toBe(r.value.standalone);
 const board=await (await request.get(await page.getByRole('link',{name:'보드 재생 JSON'}).getAttribute('href'))).json();expect(board.version).toBe(2);
 const assembled=assembleWorkspaceBoard(board);expect(assembled.ok).toBe(true);
 expect(await (await request.get(await page.getByRole('link',{name:'보드 HTML',exact:true}).getAttribute('href'))).text()).toBe(assembled.value.standalone);
 const bad=await request.get('/platform/workspace-specimen?id=timeline:project&version=3');expect(bad.status()).toBe(400);
 await page.getByRole('link',{name:'기존 견본',exact:true}).click();await expect(page).toHaveURL(url=>!url.searchParams.has('version'));
});

test('library viewport switches retain the interactive document and exact export request',async({page,request})=>{
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('/studio/library?preview=expression:waveform&version=2');
 const preview=page.getByTestId('workspace-library-preview'),device=page.getByTestId('workspace-library-device-preview');
 await preview.scrollIntoViewIfNeeded();
 const iframe=device.locator('iframe'),frame=device.frameLocator('iframe');
 const slider=frame.getByRole('slider');
 await expect(slider).toBeVisible();
 await slider.focus();await slider.press('End');
 await expect(frame.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
 const src=await iframe.getAttribute('src');
 const exports=await preview.locator('a[href*="/platform/workspace-specimen"]').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
 await iframe.evaluate(el=>{el.dataset.viewportIdentity='original';});
 const requests=[];const onRequest=r=>{if(new URL(r.url()).pathname==='/platform/workspace-specimen'||r.url().includes('_rsc='))requests.push(r.url());};
 page.on('request',onRequest);
 try{
  await device.getByRole('button',{name:'모바일 390',exact:true}).click();
  await expect(device).toHaveAttribute('data-device','390');
  await expect(iframe).toHaveAttribute('data-viewport-identity','original');
  await expect.poll(()=>iframe.evaluate(el=>el.clientWidth)).toBe(390);
  await expect(frame.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
  await expect(device.getByRole('button',{name:'모바일 390',exact:true})).toHaveAttribute('aria-pressed','true');
  await device.getByRole('button',{name:'데스크톱 1280',exact:true}).click();
  await expect.poll(()=>iframe.evaluate(el=>el.clientWidth)).toBe(1280);
  await expect(iframe).toHaveAttribute('data-viewport-identity','original');
  await expect(iframe).toHaveAttribute('src',src);
  await expect(frame.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
  expect(await preview.locator('a[href*="/platform/workspace-specimen"]').evaluateAll(links=>links.map(a=>a.getAttribute('href')))).toEqual(exports);
  expect(requests).toEqual([]);
 }finally{page.off('request',onRequest);}
 const replay=await (await request.get(await preview.getByRole('link',{name:'재생 JSON',exact:true}).getAttribute('href'))).json();
 expect(replay).toEqual({version:2,id:'expression:waveform',mode:'light'});
 const assembled=assembleWorkspaceSpecimen(replay);expect(assembled.ok).toBe(true);
 expect(await (await request.get(await preview.getByRole('link',{name:'HTML',exact:true}).getAttribute('href'))).text()).toBe(assembled.value.standalone);
 await expect(preview.getByRole('link',{name:'실제 HTML 열기',exact:true})).toHaveAttribute('href',src);
});

test('inline board is opt-in, retains a collapsed document, and replays reordered items',async({page,request})=>{
 await page.setViewportSize({width:1280,height:900});
 await page.goto('/studio/library?version=2&item=timeline:project&item=trade:ledger');
 const review=page.getByTestId('workspace-board-review'),frame=review.locator('iframe');
 await expect(review).toBeVisible();await expect(frame).toHaveCount(0);
 const button=review.getByRole('button',{name:'보드 미리보기 열기'});
 await button.click();
 await expect(frame).toHaveAttribute('sandbox','allow-scripts');
 const board=review.frameLocator('iframe');
 await expect(board.getByRole('heading',{name:'전문 작업 공간 보드',exact:true})).toBeVisible();
 await expect(board.locator('main iframe')).toHaveCount(2);
 const sources=await board.locator('main iframe').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('title')));
 await frame.evaluate(el=>{el.dataset.identity='original';});
 const src=await frame.getAttribute('src');
 await review.getByRole('button',{name:'보드 미리보기 접기'}).click();
 await expect(frame).toBeHidden();await expect(frame).toHaveCount(1);
 await button.click();await expect(frame).toHaveAttribute('data-identity','original');
 await page.getByTestId('workspace-board-items').locator('li').first().getByRole('link',{name:'아래로',exact:true}).click();
 const order=['trade:ledger','timeline:project'];
 await expect(page).toHaveURL(url=>JSON.stringify(url.searchParams.getAll('item'))===JSON.stringify(order));
 await expect(frame).toHaveCount(0);
 await button.click();
 await expect(frame).not.toHaveAttribute('src',src);
 await expect.poll(()=>board.locator('main iframe').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('title')))).toEqual([...sources].reverse());
 const href=await page.getByRole('link',{name:'보드 재생 JSON',exact:true}).getAttribute('href');
 const replay=await (await request.get(href)).json();
 expect(replay).toEqual({version:2,mode:'light',layout:'columns',items:order});
 const built=assembleWorkspaceBoard(replay);expect(built.ok).toBe(true);
 expect(await (await request.get(await frame.getAttribute('src'))).text()).toBe(built.value.standalone);
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
