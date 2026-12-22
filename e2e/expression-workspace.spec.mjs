import {test,expect} from '@playwright/test';
import {assembleExpressionWorkspace} from '../src/service/index.mjs';
test('creative controls, missing states and scientific table parity',async({page})=>{
 const load=async(preset)=>{const r=assembleExpressionWorkspace({preset,mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setContent(r.value.standalone);};
 await page.setViewportSize({width:1440,height:900});
 await load('waveform');const view=page.getByRole('region',{name:'표현 작업 공간'}),detail=page.getByRole('region',{name:'데이터 상세'});
 await view.getByRole('slider').focus();await view.getByRole('slider').press('End');await expect(detail).toContainText('80 / 80초');
 await detail.locator('summary').click();expect(JSON.parse(await detail.getByRole('textbox').inputValue()).input.data.position).toBe(80);
 await load('waveform-empty');await expect(view).toContainText('파형 기록 없음');
 await load('layers');await view.getByRole('button',{name:'배경 · 표시 · 잠김'}).click();await expect(view.getByRole('button',{name:'표시 전환'})).toBeDisabled();
 await view.getByRole('button',{name:'메인 패널 · 표시',exact:true}).click();await view.getByRole('button',{name:'표시 전환'}).click();await expect(view.getByRole('button',{name:'메인 패널 · 숨김',exact:true})).toBeVisible();
 await load('inventory');await view.getByRole('button',{name:'4 · 결정 ×7'}).click();await expect(detail).toContainText('결정 · 7개');await expect(view).toContainText('빈 슬롯');
 await load('portfolio');await view.getByRole('button',{name:'North 2026'}).click();await expect(detail).toContainText('공간의 경계');
 await load('interval');await expect(view.getByRole('row',{name:'실험군 B 미수집 미수집 미수집'})).toBeVisible();await expect(view.getByRole('row',{name:'대조군 35 50 68'})).toBeVisible();
 await load('boxplot');await expect(view.getByRole('row',{name:'A 7 12 17.5 21 25.5 41'})).toBeVisible();
 await load('matrix');await expect(view.getByRole('row',{name:'서비스 A -5 0 20'})).toBeVisible();await expect(view.getByRole('row',{name:'서비스 B 미수집 12 31'})).toBeVisible();
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});

test('scientific plots identify missing groups and distinguish zero from missing measurements',async({page})=>{
 for(const mode of ['light','dark']){
  await page.setViewportSize({width:390,height:844});const r=assembleExpressionWorkspace({preset:'interval',mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setContent(r.value.standalone);
  const plot=page.locator('.expr-interval-plot');await expect(plot.locator('[data-plot-id=a]')).toContainText('대조군');await expect(plot.locator('[data-plot-id=c]')).toContainText('미수집');await expect(plot.locator('[data-plot-id=c] svg')).toHaveCount(0);await expect(page.getByRole('region',{name:'관측 데이터 표'})).toContainText('실험군 B');
  const m=assembleExpressionWorkspace({preset:'matrix',mode});expect(m.ok,JSON.stringify(m.errors)).toBe(true);await page.setContent(m.value.standalone);await expect(page.locator('[data-value-kind=zero]')).toHaveCount(2);await expect(page.locator('[data-value-kind=missing]')).toHaveCount(2);await expect(page.locator('[data-value-kind=negative]')).toHaveText('-5');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
});
