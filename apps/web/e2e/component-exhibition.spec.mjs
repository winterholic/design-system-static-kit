import {expect, test} from '@playwright/test';

for (const width of [390, 1280]) {
  test('grouped exhibition retains category navigation and bounded previews at ' + width, async ({page}) => {
    await page.setViewportSize({width, height: 844});
    await page.goto('/components?category=buttons');
    const panel = page.getByTestId('components-list');
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    const tabs = page.getByRole('tablist', {name: '컴포넌트 카테고리'});
    await expect(tabs.getByRole('tab')).toHaveCount(17);
    const buttonTab = tabs.getByRole('tab', {name: /버튼/});
    await expect(buttonTab).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('[data-presentation="compact"]').first()).toBeVisible();
    await buttonTab.focus();
    await buttonTab.press('ArrowDown');
    const inputTab = tabs.getByRole('tab', {name: /입력/});
    await expect(inputTab).toBeFocused();
    await expect(page).toHaveURL(/category=buttons/);
    await inputTab.press('Enter');
    await expect(page).toHaveURL(/category=inputs/);
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    await expect(panel.locator('[data-presentation="control"]').first()).toBeVisible();
    await tabs.getByRole('tab', {name: /차트/}).click();
    await expect(page).toHaveURL(/category=charts/);
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    await expect(panel.locator('[data-presentation="chart"]').first()).toBeVisible();
    expect(await panel.locator('li').count()).toBeLessThanOrEqual(24);
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.goBack();
    await expect(page).toHaveURL(/category=inputs/);
    await expect(inputTab).toHaveAttribute('aria-selected', 'true');
  });
}


test('mobile chart SVG previews reserve layout space before and after scrolling', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/components?category=charts');
  const panel=page.getByTestId('components-list');
  await expect(panel).toHaveAttribute('aria-busy','false');
  const previews=panel.locator('[data-preview="static"]');
  expect(await previews.count()).toBeGreaterThan(1);
  await page.evaluate(()=>document.fonts.ready);
  const first=previews.first(), last=previews.last();
  await first.scrollIntoViewIfNeeded();
  const measure=()=>page.evaluate(()=>document.scrollingElement.scrollHeight);
  const initialHeight=await measure();
  const firstSize=await first.boundingBox();
  await last.scrollIntoViewIfNeeded();
  await expect.poll(()=>last.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await first.scrollIntoViewIfNeeded();
  await expect.poll(()=>first.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  const finalSize=await first.boundingBox();
  expect(firstSize).not.toBeNull();
  expect(finalSize).not.toBeNull();
  expect(Math.abs(finalSize.height-firstSize.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(await measure()-initialHeight)).toBeLessThanOrEqual(2);
});


test('catalog query changes use local history and reuse loaded chunks without RSC', async ({page}) => {
  await page.goto('/components?category=charts');
  const panel=page.getByTestId('components-list');
  const tabs=page.getByRole('tablist',{name:'컴포넌트 카테고리'});
  await expect(panel).toHaveAttribute('aria-busy','false');
  const seen=[];
  page.on('request',request=>seen.push({url:request.url(),rsc:request.headers().rsc==='1'}));
  await tabs.getByRole('tab',{name:/버튼/}).click();
  await expect(page).toHaveURL(/category=buttons/);
  await expect(panel.locator('[data-presentation="compact"]').first()).toBeVisible();
  await expect(panel).toHaveAttribute('aria-busy','false');
  await page.goBack();
  await expect(page).toHaveURL(/category=charts/);
  await expect(panel.locator('[data-presentation="chart"]').first()).toBeVisible();
  await expect(panel).toHaveAttribute('aria-busy','false');
  await page.goForward();
  await expect(page).toHaveURL(/category=buttons/);
  await expect(panel.locator('[data-presentation="compact"]').first()).toBeVisible();
  await expect(panel).toHaveAttribute('aria-busy','false');
  await page.getByRole('combobox',{name:'시각 패밀리'}).selectOption('family:elevated-material');
  await expect(page).toHaveURL(/family=family%3Aelevated-material/);
  expect(seen.filter(r=>r.rsc||new URL(r.url).searchParams.has('_rsc'))).toEqual([]);
  expect(seen.filter(r=>new URL(r.url).pathname.startsWith('/catalog-chunks/')).map(r=>new URL(r.url).pathname)).toEqual(['/catalog-chunks/buttons-1.json']);
});


test('catalog page readiness belongs to the loaded chunk, not only the URL', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/components');
  const panel=page.getByTestId('components-list');
  await expect(panel).toHaveAttribute('data-loaded-page','1');
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/catalog-chunks/all-2.json',async route=>{await gate;await route.continue();});
  try{
    await page.getByRole('navigation',{name:'쪽 이동'}).getByRole('button',{name:'다음'}).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(panel).toHaveAttribute('aria-busy','true');
    await expect(panel).not.toHaveAttribute('data-loaded-page','1');
    await expect(panel.locator('li')).toHaveCount(0);
  }finally{release();}
  await expect(panel).toHaveAttribute('data-loaded-page','2');
  await expect(panel).toHaveAttribute('aria-busy','false');
  expect(await panel.locator('li').count()).toBeGreaterThan(0);
  await page.goBack();
  await expect(panel).toHaveAttribute('data-loaded-page','1');
});


test('chart exhibition uses content-addressed derivatives and retains original assets', async ({page,request}) => {
  const response=await request.get('/chart-catalog-previews/manifest.json');
  expect(response.ok()).toBe(true);
  const manifest=await response.json();
  expect(manifest.items.length).toBeGreaterThan(0);
  expect(manifest.afterBytes).toBeLessThan(manifest.beforeBytes);
  const byUrl=new Map(manifest.items.map(item=>[item.candidate,item]));
  await page.goto('/components?category=charts');
  const panel=page.getByTestId('components-list');
  await expect(panel).toHaveAttribute('data-loaded-page','1');
  const urls=await panel.locator('img').evaluateAll(images=>images.map(img=>new URL(img.src).pathname));
  expect(urls.length).toBeGreaterThan(0);
  for(const url of urls){
    expect(url).toMatch(/^\/chart-catalog-previews\/[0-9a-f]{64}\.svg$/);
    expect(byUrl.has(url)).toBe(true);
  }
  const item=byUrl.get(urls[0]);
  const original=await request.get(item.original), optimized=await request.get(item.candidate);
  expect(original.ok()).toBe(true);
  expect(optimized.ok()).toBe(true);
  expect((await original.body()).length).toBe(item.beforeBytes);
  expect((await optimized.body()).length).toBe(item.afterBytes);
  expect(optimized.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
});


test('mobile charts retain ordinary paint while non-chart and desktop previews keep containment',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/components?category=charts');
  const panel=page.getByTestId('components-list');
  await expect(panel).toHaveAttribute('data-loaded-page','1');
  const chart=panel.locator('[data-presentation="chart"] [data-preview="static"]').first();
  await expect(chart).toBeVisible();
  const supports=await page.evaluate(()=>CSS.supports('content-visibility','auto'));
  if(supports){
    await expect(chart).toHaveCSS('content-visibility','visible');
    await page.setViewportSize({width:1280,height:800});
    await expect(chart).toHaveCSS('content-visibility','auto');
  }
  await expect(chart.locator('img')).toHaveAttribute('loading','lazy');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('tab',{name:/버튼/}).click();
  await expect(panel).toHaveAttribute('aria-busy','false');
  const button=panel.locator('[data-presentation="compact"] [data-preview="static"]').first();
  await expect(button).toBeVisible();
  if(supports)await expect(button).toHaveCSS('content-visibility','auto');
});


test('blocked default purpose handoff offers explicit single placement without changing content or tab', async ({page}) => {
  test.setTimeout(120000);
  await page.goto('/components/purpose/table/business?tab=composition&device=390');
  const retry = page.getByTestId('find-single-placement');
  await expect(retry).toBeVisible({timeout:30000});
  await expect(page.getByTestId('to-assemble')).toHaveCount(0);
  const href = new URL(await retry.getAttribute('href'), page.url());
  expect(href.searchParams.get('placement')).toBe('single-auto');
  expect(href.searchParams.get('tab')).toBe('composition');
  expect(href.searchParams.get('device')).toBe('390');
  await retry.click();
  await expect(page).toHaveURL(/placement=single-auto/);
  const handoff = page.getByTestId('to-assemble');
  await expect(handoff).toBeVisible({timeout:90000});
  const target = new URL(await handoff.getAttribute('href'), page.url());
  expect(target.searchParams.get('pcid')).toBe('table.business');
  expect(target.searchParams.get('device')).toBe('390');
  await expect(retry).toHaveCount(0);
});


test('input group can restore a valid registered specimen and edit the conditional prefix text',async({page})=>{
  test.setTimeout(120000);
  await page.goto('/components/purpose/form/group?device=390');
  await expect(page.getByTestId('main-preview')).toHaveCount(0);
  const restore=page.getByTestId('restore-registered-example');
  await expect(restore).toBeVisible({timeout:30000});
  await restore.click();
  await expect(page).toHaveURL(/v_addon=button/);
  await expect(page.getByTestId('main-preview')).toBeVisible({timeout:30000});
  await expect(page.getByTestId('restore-registered-example')).toHaveCount(0);
  await page.goto('/components/purpose/form/group?device=390');
  const field=page.locator('#c-addonText');
  await field.fill('123');
  await page.getByRole('button',{name:'콘텐츠 적용'}).click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('c_addonText')).toBe('"123"');
  await expect(page.getByTestId('main-preview')).toBeVisible({timeout:30000});
});


test('topbar landing example exposes a verified Studio header destination',async({page})=>{
  test.setTimeout(120000);
  await page.goto('/components/purpose/navigation/topbar?tab=composition&device=390');
  await page.getByTestId('topbar-landing-example').click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('placement')).toBe('saas-landing:marketing-landing:shell-header');
  const handoff=page.getByTestId('to-assemble');
  await expect(handoff).toBeVisible({timeout:90000});
  const params=new URL(await handoff.getAttribute('href'),page.url()).searchParams;
  expect(params.get('pcid')).toBe('navigation.topbar');
  expect(params.get('pcslot')).toBe('shell-header');
  expect(params.get('shell')).toBe('topbar');
  expect(params.get('device')).toBe('390');
  expect(JSON.parse(params.get('pc_items')).map(x=>x.href)).toEqual(['#main','#features','#pricing','#faq']);
});


test('navigation drawer example exposes a verified Studio shell destination',async({page})=>{
  test.setTimeout(120000);
  await page.goto('/components/purpose/navigation/drawer?tab=composition&device=390');
  await page.getByTestId('drawer-landing-example').click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('placement')).toBe('saas-landing:marketing-landing:shell-drawer');
  const handoff=page.getByTestId('to-assemble');
  await expect(handoff).toBeVisible({timeout:90000});
  const params=new URL(await handoff.getAttribute('href'),page.url()).searchParams;
  expect(params.get('pcid')).toBe('navigation.drawer');
  expect(params.get('pcslot')).toBe('shell-drawer');
  expect(params.get('shell')).toBe('topbar');
  expect(params.get('device')).toBe('390');
  expect(JSON.parse(params.get('pc_items')).map(x=>x.href)).toEqual(['#main','#features','#pricing','#faq']);
});
