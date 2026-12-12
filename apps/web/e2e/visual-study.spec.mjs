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
