import {test,expect} from '@playwright/test';
import {assembleCivicApplication,replayCivicApplication} from '../src/platform/families/civic-adapter.mjs';
import {civicFixture,correctionCivic,restrictedCivic,completedCivic} from '../tests/fixtures/civic-fixtures.mjs';
test('civic steps expose blockers, correct documents locally and enforce read-only records',async({page})=>{
 const r=assembleCivicApplication(civicFixture,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const form=page.getByRole('region',{name:'단계별 신청서'}),state=page.getByRole('region',{name:'신청 처리 현황'});
 await form.getByRole('button',{name:'3. 검토 및 제출'}).click();await form.getByRole('button',{name:'모의 제출'}).click();await expect(form.locator('[data-civic-message]')).toContainText('필수');
 await state.getByRole('button',{name:'신청 유형 미선택'}).click();await expect(form.getByLabel('신청 유형')).toBeFocused();await form.getByLabel('신청 유형').selectOption('facility');await form.getByLabel('희망 처리 방식').selectOption('online');
 await state.getByRole('button',{name:/증빙 서류 견본/}).click();await expect(form.locator('[data-document-id=proof]')).toBeFocused();await form.locator('[data-document-id=proof]').check();await form.locator('[data-document-id=consent]').check();
 await form.getByRole('button',{name:'다음 단계'}).click();await form.getByLabel('실제 접수가 아닌 모의 제출임을 확인').check();await form.getByRole('button',{name:'모의 제출'}).click();await expect(state.locator('[data-civic-state]')).toContainText('제출 견본');await expect(form.locator('[data-civic-message]')).toContainText('실제 접수 없음');
 await state.locator('summary').click();expect(replayCivicApplication(JSON.parse(await state.getByRole('textbox',{name:'신청 초안 JSON'}).inputValue())).ok).toBe(true);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const c=assembleCivicApplication(correctionCivic);expect(c.ok).toBe(true);await page.setContent(c.value.standalone);await form.getByRole('button',{name:'2. 서류 준비'}).click();await expect(form.getByLabel('증빙 서류 견본 · 보완 필요')).not.toBeChecked();await form.locator('[data-document-id=proof]').check();await expect(state.getByRole('list',{name:'미완료 항목'})).toContainText('미완료 항목 없음');
 const restricted=assembleCivicApplication(restrictedCivic);expect(restricted.ok).toBe(true);await page.setContent(restricted.value.standalone);await form.getByRole('button',{name:'2. 서류 준비'}).click();await expect(form.locator('[data-document-id=proof]')).toBeDisabled();
 const done=assembleCivicApplication(completedCivic);expect(done.ok).toBe(true);await page.setContent(done.value.standalone);await expect(state.locator('[data-civic-state]')).toContainText('처리 완료 기록');
});
