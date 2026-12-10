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
