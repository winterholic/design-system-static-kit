import {test,expect} from '@playwright/test';
import {assembleAssessment,replayAssessment} from '../src/platform/families/assessment-adapter.mjs';
import {assessmentFixture} from '../tests/fixtures/assessment-fixtures.mjs';
test('quiz navigation, unanswered confirmation, expiry, results and retry are local',async({page})=>{
 const r=assembleAssessment(assessmentFixture,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const q=page.getByRole('region',{name:'시험 문항 작업 공간'}),p=page.getByRole('region',{name:'응답 및 결과 작업 공간'});
 await expect(p).toContainText('제출 전 미채점');await expect(q.locator('[data-answer-state=answered]')).toHaveCount(1);await expect(q.locator('[data-answer-state=correct]')).toHaveCount(0);await p.getByRole('button',{name:'제출',exact:true}).click();await expect(p.locator('[data-assessment-message]')).toContainText('미응답');
 await q.locator('[data-question-id=q2]').click();await q.getByRole('radio',{name:'맥락에 맞는 대체 텍스트'}).check();await expect(p).toContainText('응답 2 / 3');
 await p.getByRole('button',{name:'시간 종료 (모의)'}).click();await expect(p.locator('[data-assessment-state]')).toContainText('시간 종료');await expect(p).toContainText('결과 70 / 100점');await expect(q.locator('.assessment-nav [data-answer-state=correct]')).toHaveCount(2);await expect(q.locator('.assessment-nav [data-answer-state=unanswered]')).toHaveCount(1);
 await expect(q.getByRole('radio').first()).toBeDisabled();await p.locator('summary').click();expect(replayAssessment(JSON.parse(await p.getByRole('textbox',{name:'시험 초안 JSON'}).inputValue())).ok).toBe(true);
 await p.getByRole('button',{name:'재시험'}).click();await expect(p).toContainText('응답 0 / 3');await expect(q.locator('.assessment-nav [data-answer-state=unanswered]')).toHaveCount(3);await expect(p.locator('[data-assessment-state]')).toContainText('2/2회');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
