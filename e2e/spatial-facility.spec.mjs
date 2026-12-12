import {test,expect} from '@playwright/test';
import {assembleSpatial} from '../src/service/index.mjs';
test('facility status filtering synchronizes diagram and list without altering the observation',async({page})=>{
 const r=assembleSpatial({preset:'facility',mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const map=page.getByRole('region',{name:'시설 배치도'}),list=page.getByRole('list',{name:'전체 항목 목록'});
 await expect(map.locator('[data-point-id]')).toHaveCount(4);
 await page.getByLabel('설비 상태 필터').selectOption('fault');await expect(map.locator('button:visible')).toHaveCount(1);await expect(list.locator('button:visible')).toHaveCount(1);
 await list.locator('[data-point-id=pump]').click();await expect(page.getByRole('region',{name:'선택 상세'})).toContainText('장애');
 await page.getByLabel('설비 상태 필터').selectOption('unknown');await expect(list.locator('button:visible')).toHaveCount(2);await expect(map.locator('button:visible')).toHaveCount(1);
 await list.locator('[data-point-id=offline]').click();await expect(page.getByRole('region',{name:'선택 상세'})).toContainText('좌표 없음');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
