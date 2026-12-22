import {test,expect} from '@playwright/test';
import {assembleLedger} from '../src/platform/families/ledger-adapter.mjs';
import {ledgerFixture,emptyLedger} from '../tests/fixtures/ledger-fixtures.mjs';
test('ledger separates draft imbalance and reconciliation differences and missing records',async({page})=>{
 const r=assembleLedger(ledgerFixture,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const journal=page.getByRole('region',{name:'전표 원장'}),rec=page.getByRole('region',{name:'거래 대사'});
 const adjustment=journal.locator('[data-entry-id=adjustment]');await adjustment.focus();await adjustment.press('Enter');await expect(journal.getByRole('status')).toContainText('불균형 1원');
 await expect(journal.getByRole('region',{name:'선택 전표 차변·대변'})).toContainText('1,001원');
 await rec.getByLabel('대사 상태 필터').selectOption('mismatch');await expect(rec.locator('[data-reconcile-id]')).toHaveCount(1);
 await rec.locator('[data-reconcile-state=mismatch]').click();await expect(rec.locator('.ledger-facts')).toContainText('-1원');
 await rec.getByLabel('대사 상태 필터').selectOption('ledger-only');await rec.locator('[data-reconcile-state=ledger-only]').click();await expect(rec.locator('.ledger-facts')).toContainText('기록 없음');
 await page.setViewportSize({width:390,height:844});const sc=journal.getByRole('region',{name:'선택 전표 차변·대변'});expect(await sc.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const empty=assembleLedger(emptyLedger);expect(empty.ok).toBe(true);await page.setContent(empty.value.standalone);await expect(journal).toContainText('전표 기록 없음');await expect(rec).toContainText('해당 대사 기록 없음');
});

test('ledger emphasizes selected totals and explicit reconciliation states in both themes',async({page})=>{
 for(const mode of ['light','dark']){
  const r=assembleLedger(ledgerFixture,{mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:390,height:844});await page.setContent(r.value.standalone);
  const journal=page.getByRole('region',{name:'전표 원장'}),rec=page.getByRole('region',{name:'거래 대사'});
  await journal.locator('[data-entry-id=adjustment]').click();await expect(journal.getByRole('status')).toHaveAttribute('data-balance','unbalanced');await expect(journal.locator('[data-ledger-total=true]')).toContainText('합계');
  await rec.getByLabel('대사 상태 필터').selectOption('mismatch');await rec.locator('button[data-reconcile-state=mismatch]').click();await expect(rec.getByRole('status')).toHaveAttribute('data-reconcile-status','mismatch');await expect(rec.locator('dd[data-ledger-difference=true]')).toHaveText('-1원');
  await rec.getByLabel('대사 상태 필터').selectOption('ledger-only');await rec.locator('button[data-reconcile-state=ledger-only]').click();await expect(rec.locator('dd[data-ledger-difference=true]')).toHaveText('기록 없음');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
});
