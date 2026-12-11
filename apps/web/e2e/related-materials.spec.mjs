import {test,expect} from '@playwright/test';
import * as core from '@winterholic/design-system-static-kit/service';

for(const entry of [
  {path:'/materials/typography?system=tech-erp&view=specimen&mode=dark',label:'팔레트',kind:'palette',anchor:'type-system:tech-erp'},
  {path:'/components/purpose/card/pricing?tab=overview&visual=bold&mode=dark',label:'타이포 시스템',kind:'type-system',anchor:'purpose:card.pricing'},
]){
  test(`related materials show exact Core order for ${entry.kind} from ${entry.anchor}`,async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto(entry.path);
    const panel=page.getByTestId('related-materials');
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId('related-ranked')).toHaveCount(0);
    expect(await panel.getAttribute('data-core-request')).toBeNull();
    await panel.getByRole('link',{name:entry.label,exact:true}).click();
    await expect(page).toHaveURL(new RegExp('related='+entry.kind));
    await expect(panel.getByTestId('related-ranked')).toBeAttached();
    const query=JSON.parse(await panel.getAttribute('data-core-request'));
    expect(query.kind).toBe(entry.kind);
    expect(query.mode).toBe('dark');
    expect(query.selected).toContain(entry.anchor);
    const expected=core.recommendMaterials(query);
    expect(expected.ok).toBe(true);
    const rows=await panel.getByTestId('related-ranked').locator(':scope > li').evaluateAll(nodes=>nodes.map(node=>({id:node.dataset.materialId,score:Number(node.dataset.score)})));
    expect(rows).toEqual(expected.value.ranked.slice(0,6).map(({id,score})=>({id,score})));
    if(expected.value.blocked.length){
      const blocked=panel.getByTestId('related-blocked');
      await blocked.locator('summary').click();
      await expect(blocked.locator('ul > li')).toHaveCount(Math.min(6,expected.value.blocked.length));
      await expect(blocked).toContainText(expected.value.blocked[0].blocked[0].reason);
    }
    await page.goBack();
    await expect(panel.getByTestId('related-ranked')).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get('mode')).toBe('dark');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test('layout relation slots mirror actual Core slot contracts',async({page})=>{
  const record=core.getPlatformMaterial({id:'layout:bento'});
  expect(record.ok).toBe(true);
  await page.goto('/components/layout:bento?tab=composition');
  const panel=page.getByTestId('layout-relations');
  await panel.locator('summary').click();
  const rows=await panel.locator('[data-slot]').evaluateAll(nodes=>nodes.map(node=>({name:node.dataset.slot,min:Number(node.dataset.min),max:Number(node.dataset.max),accepts:[...node.querySelectorAll('[data-accept]')].map(el=>el.dataset.accept)})));
  expect(rows).toEqual(record.value.slots.map(({name,min,max,accepts})=>({name,min,max,accepts})));
});
test('chart relationship panel retains registered token names and exact preset handoff',async({page})=>{
  const id='chart-preset:erp-quarterly-revenue';
  const record=core.getMaterial({id});
  expect(record.ok).toBe(true);
  await page.goto('/components/'+id+'?tab=tokens');
  const panel=page.getByTestId('chart-relations');
  await panel.locator('summary').click();
  expect(await panel.locator('[data-token]').evaluateAll(nodes=>nodes.map(node=>node.dataset.token))).toEqual(record.value.tokens??[]);
  const href=await panel.getByRole('link',{name:'이 차트로 Studio 조립 시험'}).getAttribute('href');
  expect(new URL(href,'http://localhost').searchParams.get('chart')).toBe('erp-quarterly-revenue');
});
test('style relations query one selected style and hand off exact recommended material',async({page})=>{
  await page.goto('/materials/styles?purpose=work-dashboard');
  const region=page.getByRole('region',{name:'스타일 맥락 관계 탐색'});
  await expect(region.getByTestId('related-materials')).toHaveCount(0);
  await region.getByRole('navigation',{name:'추천 기준 스타일'}).getByRole('link').first().click();
  const panel=region.getByTestId('related-materials');
  await panel.getByRole('link',{name:'시각 패밀리',exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('related')==='family');
  await expect(panel).toHaveAttribute('data-core-request', /"kind":"family"/);
  const query=JSON.parse(await panel.getAttribute('data-core-request'));
  expect(query.styleContext).toMatch(/^style-context:/);
  expect(query.kind).toBe('family');
  expect(query.context).toBe('dashboard');
  const expected=core.recommendMaterials(query);
  expect(expected.ok).toBe(true);
  const rows=panel.getByTestId('related-ranked').locator(':scope > li');
  await expect(rows).toHaveCount(Math.min(6,expected.value.ranked.length));
  expect(await rows.evaluateAll(nodes=>nodes.map(node=>node.dataset.materialId))).toEqual(expected.value.ranked.slice(0,6).map(row=>row.id));
  if(expected.value.ranked.length){
    const href=await rows.first().getByRole('link',{name:'Studio에서 조합 시험'}).getAttribute('href');
    const params=new URL(href,'http://localhost').searchParams;
    expect(params.get('purpose')).toBe('work-dashboard');
    expect(params.get('style')).toBe(query.styleContext.split(':')[1]);
    expect(params.get('family')).toBe(expected.value.ranked[0].id.split(':')[1]);
  }
});
