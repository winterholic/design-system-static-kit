import {test,expect} from '@playwright/test';
import {assembleTimeline} from '../src/service/index.mjs';
test('reservation draft repairs conflict, blocks locked track, keeps original and supports replay',async({page})=>{
 const r=assembleTimeline({preset:'reservation',mode:'light'});expect(r.ok).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const draft=page.locator('.timeline-draft');await draft.locator('summary').click();
 const json=draft.getByRole('textbox',{name:'일정 초안 JSON'}),before=await json.inputValue();
 await draft.getByLabel('편집 구간').selectOption('r2');await draft.getByLabel('대상 트랙').selectOption('room-c');await draft.getByRole('button',{name:'초안 적용'}).click();await expect(draft.getByRole('status')).toContainText('변경 거절');expect(await json.inputValue()).toBe(before);
 await draft.getByLabel('대상 트랙').selectOption('room-b');await draft.getByRole('button',{name:'초안 적용'}).click();await expect(draft.getByRole('status')).toContainText('로컬 초안 반영');
 expect(JSON.parse(await json.inputValue()).input.intervals.find(x=>x.id==='r2').trackId).toBe('room-b');
 await expect(page.locator('.timeline-row[data-track-id=room-a] [data-interval-id=r2]')).toHaveCount(1);await expect(draft.getByRole('region',{name:'초안 시간축'}).locator('[data-draft-interval=r2]')).toHaveCount(1);
 expect(assembleTimeline(JSON.parse(await json.inputValue())).ok).toBe(true);
 await draft.getByRole('button',{name:'초안 초기화'}).click();expect(await json.inputValue()).toBe(before);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
