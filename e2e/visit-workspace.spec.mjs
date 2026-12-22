import {test,expect} from '@playwright/test';
import {assembleVisits} from '../src/platform/families/visit-adapter.mjs';
import {visitFixture,restrictedVisits,emptyVisits} from '../tests/fixtures/visit-fixtures.mjs';
test('visit history, appointment filters, restricted values and missing measurements',async({page})=>{
 const r=assembleVisits(visitFixture,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const history=page.getByRole('region',{name:'방문 기록 연표'}),schedule=page.getByRole('region',{name:'예약 일정'}),detail=history.getByRole('region',{name:'선택 방문 상세'});
 await expect(detail).toContainText('72.0 kg');await expect(detail).toContainText('접근 제한');
 await schedule.getByLabel('예약 상태 필터').selectOption('completed');await expect(schedule.locator('[data-appointment-id]')).toHaveCount(2);
 await schedule.locator('[data-appointment-id=appointment-a]').getByRole('button',{name:'연결 방문 보기'}).click();
 await expect(history.locator('[data-visit-id=visit-a]')).toBeFocused();await expect(detail).toContainText('36.5 ℃');await expect(detail).toContainText('미측정');await expect(schedule.locator('.visit-filter-count')).toContainText('예약 기록 2 /');await detail.getByRole('button',{name:'연결 예약으로 돌아가기'}).click();await expect(schedule.locator('[data-appointment-id=appointment-a]').getByRole('button',{name:'연결 방문 보기'})).toBeFocused();
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const masked=assembleVisits(restrictedVisits);expect(masked.ok).toBe(true);await page.setContent(masked.value.standalone);await expect(detail).toContainText('접근 제한');await expect(history).not.toContainText('72.0 kg');
 const empty=assembleVisits(emptyVisits);expect(empty.ok).toBe(true);await page.setContent(empty.value.standalone);await expect(history).toContainText('방문 기록 없음');await expect(schedule).toContainText('해당 예약 기록 없음');
});
