import {test,expect} from '@playwright/test';
import {renderInventoryCandidate,attachInventoryCandidate,integer,INVENTORY_CANDIDATE_CSS} from '../src/platform/families/inventory-grid-candidate.mjs';
const fixture={
  "title": "12월 재고 조정",
  "rows": [
    {
      "id": "a",
      "sku": "RM-4812",
      "name": "스테인리스 체결 부품 20mm",
      "location": "인천 제2센터 / A-12",
      "available": 120,
      "quantity": 18
    },
    {
      "id": "b",
      "sku": "RM-4813",
      "name": "정밀 가공 하우징",
      "location": "평택 제1센터 / B-09",
      "available": 8,
      "quantity": 3,
      "issue": "이전 요청 부분 실패 · 재검토 필요"
    },
    {
      "id": "c",
      "sku": "RM-4820",
      "name": "검수 대기 소재",
      "location": "인천 제2센터 / Q-04",
      "available": 50,
      "quantity": 0,
      "locked": true
    }
  ]
};
test('local inventory edits, cancel, errors, lock, instance isolation and scroll',async({page})=>{
  // Candidate-only token fixture; not a platform palette or a visual family approval.
  const tokens=':root{--kit-text:#17212d;--kit-muted:#49586a;--kit-surface:#fff;--kit-sunken:#eef1f4;--kit-border:#adb8c4;--kit-radius:4px;--kit-sp-item:16px;--kit-sp-near:8px;--kit-sp-tight:4px;--kit-t-sub:20px;--kit-t-small:14px;--kit-t-caption:12px;--kit-heading:system-ui;--kit-mono:monospace;--kit-danger:#a31324;--kit-action:#23466c;--kit-on-action:#fff;--kit-focus:#005fcc}body{margin:12px;font:14px system-ui}';
  for(const width of [390,1280,1440,1600]){
    await page.setViewportSize({width,height:850});
    await page.setContent('<style>'+tokens+INVENTORY_CANDIDATE_CSS+'</style>'+renderInventoryCandidate(fixture,'one')+renderInventoryCandidate(fixture,'two'));
    await page.addScriptTag({content:integer.toString()+';'+attachInventoryCandidate.toString()+';document.querySelectorAll("[data-inv-root]").forEach(attachInventoryCandidate);'});
    const roots=page.locator('[data-inv-root]'),first=roots.nth(0),second=roots.nth(1),row=first.locator('[data-inv-row="a"]'),input=row.locator('[data-inv-input]');
    await row.locator('[data-inv-edit]').click();
    await expect(input).toBeFocused();
    await input.fill('121');await input.press('Enter');
    await expect(input).toHaveAttribute('aria-invalid','true');
    await expect(row.locator('[data-inv-error]')).toContainText('0~120');
    await input.fill('23');await input.press('Escape');
    await expect(row.locator('[data-inv-value]')).toHaveText('18');
    await expect(row.locator('[data-inv-edit]')).toBeFocused();
    await row.locator('[data-inv-edit]').click();await input.fill('23');await input.press('Enter');
    await expect(row.locator('[data-inv-value]')).toHaveText('23');
    await expect(first.locator('[data-inv-count]')).toContainText('변경 1건');
    await expect(second.locator('[data-inv-count]')).toContainText('변경 0건');
    await expect(first.locator('[data-inv-row="c"] [data-inv-edit]')).toBeDisabled();
    await expect(first.locator('[data-inv-live]')).toContainText('서버 저장은 하지 않았습니다');
    const region=first.locator('.inv-scroll');await region.evaluate(el=>el.scrollLeft=el.scrollWidth);
    const pinned=await first.locator('tbody th').first().boundingBox(),regionBox=await region.boundingBox();
    expect(Math.abs(pinned.x-regionBox.x)).toBeLessThan(4);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
