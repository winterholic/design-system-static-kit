import {test,expect} from '@playwright/test';
import {assembleIdeWorkspace} from '../src/platform/families/ide-workspace-adapter.mjs';
import {ideFixture} from '../tests/fixtures/ide-workspace-fixture.mjs';
test('IDE file selection binds code and diagnostics, preserves drafts, supports resize and narrow layout',async({page},info)=>{
 const result=assembleIdeWorkspace(ideFixture);expect(result.ok,JSON.stringify(result.errors)).toBe(true);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:900});await page.setContent(result.value.standalone);
 const tree=page.locator('[data-purpose="table.tree"]'),editor=page.getByRole('textbox',{name:'로컬 코드 초안'}),log=page.locator('[data-purpose="table.log-viewer"]');
 await expect(editor).toHaveValue(ideFixture.files[0].after);await expect(log.locator('tbody tr:visible')).toHaveCount(1);await expect(log.locator('tbody tr:visible')).toContainText('UPSTREAM_TIMEOUT');
 const initial=tree.getByRole('treeitem',{name:'reconcile.mjs',exact:true});
 await expect(initial).toBeVisible();await expect(initial).toHaveAttribute('tabindex','0');
 await expect(tree.locator('[role=treeitem][tabindex="0"]')).toHaveCount(1);
 // CSS disclosure glyphs participate in Chromium's accessible name. Match the
 // exact text label of each branch, and independently verify visible expanded state.
 for(const name of ['src','services','inventory']){
  const branch=tree.getByRole('treeitem',{name:new RegExp('(?:^|\\s)'+name+'$')}).filter({hasText:new RegExp('^'+name+'$')});
  await expect(branch).toBeVisible();await expect(branch).toHaveAttribute('aria-expanded','true');
 }
 await expect(tree.getByRole('treeitem',{name:'client.mjs',exact:true})).toBeVisible();
 await expect(page.locator('body')).toBeFocused();
 await editor.fill('const retry = 5;');await tree.getByRole('treeitem',{name:'client.mjs',exact:true}).click();
 await expect(editor).toHaveValue(ideFixture.files[1].after);await expect(log.locator('tbody tr:visible')).toContainText('RETRY_SCHEDULED');
 await tree.getByRole('treeitem',{name:'reconcile.mjs',exact:true}).focus();await page.keyboard.press('Enter');await expect(editor).toHaveValue('const retry = 5;');
 const compare=page.getByRole('tab',{name:'변경 비교'});await compare.click();await expect(page.getByRole('tabpanel',{name:'변경 비교'})).toContainText('const retry = 5;');await expect(editor).toBeHidden();
 await compare.press('ArrowLeft');await expect(page.getByRole('tab',{name:'초안 편집'})).toBeFocused();await expect(editor).toHaveValue('const retry = 5;');
 await page.getByRole('button',{name:'초기 초안 복원'}).click();await expect(editor).toHaveValue(ideFixture.files[0].after);
 const range=page.getByRole('slider',{name:'탐색기 너비'}),grid=page.locator('.ide-workspace-grid');const before=await tree.boundingBox();
 await range.focus();await range.press('End');await expect(range).toHaveValue('42');expect((await tree.boundingBox()).width).toBeGreaterThan(before.width);
 for(const width of [1280,1440,1600,390]){await page.setViewportSize({width,height:900});await expect(grid).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);if(width===1440||width===390)await info.attach('ide-'+width,{body:await page.screenshot({fullPage:true}),contentType:'image/png'});}
 await expect(range).toBeHidden();await expect(editor).toBeVisible();expect(errors).toEqual([]);
});

test('IDE diff stacks within a constrained code panel at desktop viewport width',async({page})=>{
 const result=assembleIdeWorkspace(ideFixture);expect(result.ok,JSON.stringify(result.errors)).toBe(true);
 await page.setViewportSize({width:1440,height:900});await page.setContent(result.value.standalone);
 const code=page.locator('[data-purpose="table.diff"]');
 await code.evaluate(e=>e.style.width='390px');await page.getByRole('tab',{name:'변경 비교'}).click();
 const parts=code.locator('.pf-diff section');await expect(parts).toHaveCount(2);
 expect((await parts.nth(1).boundingBox()).y).toBeGreaterThan((await parts.nth(0).boundingBox()).y);
 expect(await code.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
});
