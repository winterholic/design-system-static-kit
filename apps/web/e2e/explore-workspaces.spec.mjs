import {expect,test} from '@playwright/test';
import {optionStates,pick} from './helpers/select.mjs';
test('Explore browse modes isolate gallery and actual registered groups',async({page})=>{
  await page.goto('/explore');
  const nav=page.getByRole('navigation',{name:'Explore 탐색 방식'});
  await expect(page.locator('ul[aria-labelledby="explore-all"] > li').first()).toBeVisible();
  await expect(page.getByTestId('platform-cases')).toHaveCount(0);
  await nav.getByRole('link',{name:'페이지 유형',exact:true}).click();
  await expect(page.getByTestId('explore-groups')).toBeVisible();
  const group=page.getByTestId('explore-groups').locator('[data-group]').first();
  const id=await group.getAttribute('data-group');
  await group.getByRole('link').click();
  await expect(page).toHaveURL(/view=types/);
  await expect.poll(() => new URL(page.url()).searchParams.get('type')).toBe(id);
  await expect(page.locator('ul[aria-labelledby="explore-all"] > li').first()).toBeVisible();
  await expect(page.getByTestId('explore-groups')).toHaveCount(0);
  await page.goBack();
  await expect(page.getByTestId('explore-groups')).toBeVisible();
  await nav.getByRole('link',{name:'스타일',exact:true}).click();
  await expect(page).toHaveURL(/view=styles/);
  await expect(page.getByTestId('explore-groups')).toBeVisible();
  await nav.getByRole('link',{name:'조립 사례'}).click();
  await expect(page.getByTestId('platform-cases')).toBeVisible();
  await expect(page.locator('ul[aria-labelledby="explore-all"]')).toHaveCount(0);
  await nav.getByRole('link',{name:'재료 비교'}).click();
  await expect(page).toHaveURL(/\/explore\/materials(?:\?|$)/, {timeout:30_000});
  await expect(page.getByTestId('compare-results')).toBeVisible({timeout:30_000});
  await expect(page.getByTestId('compare-result')).toHaveCount(2);
  await expect(page.getByRole('group',{name:'비교할 조건'})).toBeVisible();
  await expect(page.getByRole('group',{name:/공통 재료/})).toBeVisible();
});

for(const width of [390,1280]){
  test('Exhibition card actions preserve actual design and related scope at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:844});
    await page.goto('/explore');
    const gallery=page.locator('ul[aria-labelledby="explore-all"]');
    const cards=gallery.locator('[data-design]');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeLessThanOrEqual(24);
    expect(await gallery.locator('iframe').count()).toBe(0);
    expect(await gallery.locator('[data-preview="static"] img').count()).toBe(await cards.count());
    const card=cards.first();
    const id=await card.getAttribute('data-design');
    const type=await card.getAttribute('data-page-type');
    const style=await card.getAttribute('data-style');
    const edit=await card.getByTestId('design-studio-link').getAttribute('href');
    await card.getByRole('link',{name:/같은 유형·스타일 보기/}).click();
    await expect(page).toHaveURL(url=>url.searchParams.get('type')===type&&url.searchParams.get('style')===style);
    await expect(cards.first()).toBeVisible();
    const scoped=await cards.evaluateAll(nodes=>nodes.map(node=>[node.dataset.pageType,node.dataset.style]));
    expect(scoped.every(([t,s])=>t===type&&s===style)).toBe(true);
    await page.goBack();
    await expect(page).toHaveURL(/\/explore$/);
    await cards.first().locator('a[href^="/explore/"]').click();
    await expect(page).toHaveURL(url=>url.pathname==='/explore/'+id);
    await expect(page.getByRole('link',{name:'Studio에서 열기'})).toHaveAttribute('href',edit);
    const scopes=page.getByRole('navigation',{name:'비슷한 디자인 탐색'});
    await expect(scopes.getByRole('link',{name:'같은 페이지 유형'})).toHaveAttribute('href','/explore?type='+encodeURIComponent(type));
    await expect(scopes.getByRole('link',{name:'같은 스타일'})).toHaveAttribute('href','/explore?style='+encodeURIComponent(style));
    await page.goBack();
    await expect(cards.first()).toHaveAttribute('data-design',id);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test('search draft and filter changes commit together without stale debounce overwrites',async({page})=>{
  await page.goto('/explore?page=2');
  const type=page.getByRole('combobox',{name:'페이지 유형'});
  const first=(await optionStates(page,type)).find(row=>row.value);
  expect(first).toBeTruthy();
  const search=page.getByRole('searchbox',{name:'검색'});
  // A filter click immediately following typing must include the draft even
  // before the 250ms search timer has fired.
  await search.fill('saas');
  await pick(page,type,first.value);
  await expect(page).toHaveURL(url=>url.searchParams.get('q')==='saas'&&url.searchParams.get('type')===first.value&&!url.searchParams.has('page'));
  // Wait beyond the actual debounce interval and assert neither value was lost.
  await page.waitForTimeout(350);
  await expect(page).toHaveURL(url=>url.searchParams.get('q')==='saas'&&url.searchParams.get('type')===first.value);
  await page.reload();
  await expect(search).toHaveValue('saas');
  await expect(type).toHaveAttribute('data-value',first.value);
  await search.fill('another draft');
  await page.getByRole('button',{name:'초기화'}).click();
  await expect(page).toHaveURL(/\/explore$/);
  await page.waitForTimeout(350);
  await expect(page).toHaveURL(/\/explore$/);
  await expect(search).toHaveValue('');
});
test('gallery pagination has real non-navigable boundary controls and exact history',async({page})=>{
  await page.goto('/explore');
  const pager=page.getByRole('navigation',{name:'쪽 이동'});
  const prev=pager.getByRole('link',{name:'이전',exact:true}),next=pager.getByRole('link',{name:'다음',exact:true});
  await expect(prev).toHaveAttribute('aria-disabled','true');
  expect(await prev.getAttribute('href')).toBeNull();
  await next.click();
  await expect(page).toHaveURL(/page=2/);
  await expect(prev).toHaveAttribute('href','/explore');
  await page.goBack();
  await expect(page).toHaveURL(/\/explore$/);
  await page.goto('/explore?page=99999');
  await expect(next).toHaveAttribute('aria-disabled','true');
  expect(await next.getAttribute('href')).toBeNull();
  await expect(prev).toHaveAttribute('href',/page=\d+$/);
});
