import {test,expect} from '@playwright/test';
import {assembleSpatial} from '../src/platform/families/spatial-adapter.mjs';
import {seatLayout,locationLayout,emptyLocation} from '../tests/fixtures/spatial-fixtures.mjs';
test('seat map and keyboard list synchronize local selection and preserve unavailable seats',async({page})=>{
 const r=assembleSpatial(seatLayout);expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const map=page.getByRole('region',{name:'좌석 배치도'}),list=page.getByRole('list',{name:'전체 항목 목록'}),tray=page.getByRole('list',{name:'선택한 항목'});
 await expect(map.locator('[data-point-id]')).toHaveCount(12);await expect(map.locator('[data-point-id=s3]')).toBeDisabled();
 await map.locator('[data-point-id=s1]').click();await expect(list.locator('[data-point-id=s1]')).toHaveAttribute('aria-pressed','true');
 const s2=list.locator('[data-point-id=s2]');await s2.focus();await s2.press('Enter');await list.locator('[data-point-id=s4]').click();
 await expect(page.locator('[data-spatial-message]')).toContainText('한도');await expect(tray.locator('button')).toHaveCount(2);
 await tray.getByRole('button',{name:'A1 선택 해제'}).click();await expect(map.locator('[data-point-id=s1]')).toHaveAttribute('aria-pressed','false');await expect(list.locator('[data-point-id=s1]')).toBeFocused();
 await page.getByLabel('접근 가능 좌석만 표시').check();await expect(list.locator('button:visible')).toHaveCount(2);
 await page.setViewportSize({width:390,height:844});await expect(map).not.toBeVisible();await page.getByRole('button',{name:'배치도 표시'}).click();await expect(map).toBeVisible();await expect(page.getByRole('button',{name:'배치도 접기'})).toHaveAttribute('aria-expanded','true');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);await page.getByRole('button',{name:'배치도 접기'}).click();await expect(map).not.toBeVisible();
});
test('schematic route preserves missing coordinates, unknown route and empty state',async({page})=>{
 const r=assembleSpatial(locationLayout,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const map=page.getByRole('region',{name:'위치 배치도'}),list=page.getByRole('list',{name:'전체 항목 목록'});
 await expect(map.locator('[data-point-id]')).toHaveCount(4);await expect(map.locator('[data-route-id=candidate]')).toHaveClass(/is-unknown/);
 await list.locator('[data-point-id=missing]').click();await expect(page.getByRole('region',{name:'선택 상세'})).toContainText('좌표 없음');
 await expect(map.locator('[data-point-id=missing]')).toHaveCount(0);
 const empty=assembleSpatial(emptyLocation);expect(empty.ok).toBe(true);await page.setContent(empty.value.standalone);await expect(page.locator('.spatial-view')).toContainText('등록된 위치 없음');
});
