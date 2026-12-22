import {test,expect} from '@playwright/test';
import {assembleApplicantReview} from '../src/platform/families/applicant-adapter.mjs';
import {applicantFixture,restrictedApplicants,emptyApplicants} from '../tests/fixtures/applicant-fixtures.mjs';
test('compare two synthetic applicants without ranking, filter stages and preserve restricted evidence',async({page})=>{
 const r=assembleApplicantReview(applicantFixture,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const left=page.getByRole('region',{name:'지원자 기록'}),right=page.getByRole('region',{name:'비교 및 인터뷰'});
 const first=left.locator('[data-applicant-id=DEMO-102]');await first.focus();await first.press('Enter');await left.locator('[data-applicant-id=DEMO-101]').click();
 const comparison=right.getByRole('region',{name:'평가 비교표'});await expect(comparison.getByRole('columnheader').nth(1)).toHaveText('DEMO-102');await expect(comparison).toContainText('접근 제한');await expect(comparison).toContainText('미평가');
 await left.locator('[data-applicant-id=DEMO-103]').click();await expect(left.locator('[data-applicant-message]')).toContainText('한도');
 await right.getByLabel('인터뷰 상태 필터').selectOption('scheduled');await expect(right.locator('[data-interview-id]')).toHaveCount(1);
 await left.getByLabel('지원 단계 필터').selectOption('rejected');await expect(left.locator('[data-applicant-id]')).toHaveCount(1);await expect(comparison.getByRole('columnheader')).toHaveCount(3);await expect(left.locator('.applicant-filter-count')).toContainText('비교 선택 2/2명');await right.getByRole('button',{name:'DEMO-102 비교 해제'}).click();await expect(right.getByRole('button',{name:'DEMO-101 비교 해제'})).toBeFocused();await expect(comparison.getByRole('columnheader')).toHaveCount(2);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const masked=assembleApplicantReview(restrictedApplicants);expect(masked.ok).toBe(true);await page.setContent(masked.value.standalone);await left.locator('[data-applicant-id=DEMO-101]').click();await expect(comparison).toContainText('접근 제한');await expect(comparison).not.toContainText('부분 확인');
 const empty=assembleApplicantReview(emptyApplicants);expect(empty.ok).toBe(true);await page.setContent(empty.value.standalone);await expect(left).toContainText('해당 지원 기록 없음');
});
