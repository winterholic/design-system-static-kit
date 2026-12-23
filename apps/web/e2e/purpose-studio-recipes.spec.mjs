import {test,expect} from '@playwright/test';
test('explicit Studio recipe confirms the real placement and preserves the device on handoff',async({page})=>{
 await page.goto('/studio/purpose-recipes?family=purpose:table.dense&device=390');
 const result=page.getByTestId('purpose-recipe-result');
 await expect(result).toHaveAttribute('data-family','purpose:table.dense');
 const handoff=page.getByTestId('purpose-recipe-handoff');
 await expect(handoff).toBeVisible();
 const url=new URL(await handoff.getAttribute('href'),'https://local.test');
 expect(url.searchParams.get('pcid')).toBe('table.dense');expect(url.searchParams.get('pcslot')).toBe('detail');expect(url.searchParams.get('pcvisual')).toBe('quiet');expect(url.searchParams.get('device')).toBe('390');
 await page.getByLabel('목적 재료 (23개)').selectOption('purpose:button.fab');
 await page.getByRole('button',{name:'조립 경로 확인'}).click();
 await expect(result).toHaveAttribute('data-family','purpose:button.fab');
 await expect(handoff).toBeVisible();
 expect(new URL(await handoff.getAttribute('href'),'https://local.test').searchParams.get('pcslot')).toBe('shell-action');
 await page.goto('/studio/purpose-recipes?family=invalid');
 await expect(page.getByTestId('purpose-recipe-invalid')).toBeVisible();
 await expect(handoff).toHaveCount(0);
});
