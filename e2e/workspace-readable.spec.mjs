import {test,expect} from '@playwright/test';
import {assembleWorkspaceSpecimen,assembleWorkspaceBoard} from '../src/service/index.mjs';
const build=(id,mode='light')=>{const r=assembleWorkspaceSpecimen({version:2,id,mode});expect(r.ok).toBe(true);return r.value.standalone;};
test('readable timeline retains geometry, selection and full labels across resizing',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.setContent(build('timeline:project'));
 const indexed=page.locator('.timeline-interval[data-study-index]');await expect(indexed.first()).toBeVisible();
 const b=page.locator('.timeline-interval').first();
 const original=await b.evaluate(e=>({aria:e.getAttribute('aria-label'),left:e.style.left,width:e.style.width,top:e.style.top,id:e.dataset.intervalId}));
 await expect(page.getByRole('region',{name:'시간축 구간 목록'})).toBeVisible();
 await b.click();await expect(b).toHaveAttribute('aria-pressed','true');
 await page.setViewportSize({width:390,height:900});await expect(indexed).toHaveCount(0);
 await expect(b.locator('span')).toBeVisible();await expect(page.getByRole('region',{name:'시간축 구간 목록'})).toHaveCount(0);
 await page.setViewportSize({width:1440,height:900});await expect(indexed.first()).toBeVisible();
 expect(await b.evaluate(e=>({aria:e.getAttribute('aria-label'),left:e.style.left,width:e.style.width,top:e.style.top,id:e.dataset.intervalId}))).toEqual(original);
 await expect(b).toHaveAttribute('aria-pressed','true');
});
test('readable ledger persists structured notes after filters and selection rerender',async({page})=>{
 await page.setViewportSize({width:390,height:900});await page.setContent(build('trade:ledger'));
 const filter=page.locator('.ledger-view select');await filter.selectOption('statement-only');
 const b=page.locator('[data-reconcile-id]').first();await expect(b.locator('.ledger-study-note>span')).toHaveCount(3);
 await expect(b).toHaveAttribute('aria-label',/원장 기록 없음/);
 await b.click();await expect(b).toHaveAttribute('aria-pressed','true');
 await expect(b.locator('.ledger-study-note>span')).toHaveCount(3);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
test('readable board executes isolated runtime and preserves local interaction',async({page})=>{
 const r=assembleWorkspaceBoard({version:2,mode:'light',layout:'columns',items:['timeline:project','expression:waveform']});expect(r.ok).toBe(true);
 await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const frames=page.locator('iframe[sandbox="allow-scripts"]');await expect(frames).toHaveCount(2);
 const first=page.frameLocator('iframe').first(),second=page.frameLocator('iframe').nth(1);
 await expect(first.locator('.timeline-interval').first()).toBeVisible();
 const slider=second.getByRole('slider');await slider.focus();await slider.press('End');
 await expect(second.getByRole('region',{name:'데이터 상세'})).toContainText('80 / 80초');
 expect(await frames.evaluateAll(fs=>fs.every(f=>f.contentDocument===null))).toBe(true);
});
