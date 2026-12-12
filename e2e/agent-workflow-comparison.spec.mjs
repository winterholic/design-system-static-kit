import {test,expect} from '@playwright/test';
import {assembleAgentConversation} from '../src/platform/families/agent-conversation-adapter.mjs';
import {branchingAgent} from '../tests/fixtures/agent-run-fixtures.mjs';
import {assembleDesign} from '../src/service/index.mjs';
import {modelComparisonRequest,comparisonFixture} from '../src/platform/families/model-comparison.mjs';
test('typed plan editor changes only draft and rejects cycle/port mismatch',async({page})=>{
 const r=assembleAgentConversation(branchingAgent);expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const editor=page.locator('.workflow-draft');await editor.locator('summary').click();
 const output=editor.getByRole('textbox',{name:'초안 JSON',exact:true}),before=await output.inputValue();
 const original=await page.locator('[data-purpose="table.log-viewer"]').innerText();
 await editor.getByLabel('출발 노드').selectOption('write');await editor.getByLabel('도착 노드').selectOption('search');await editor.getByRole('button',{name:'연결 추가'}).click();
 await expect(editor.getByRole('status')).toContainText('순환');expect(await output.inputValue()).toBe(before);
 await editor.getByLabel('새 노드 ID').fill('new-step');await editor.getByLabel('노드 이름').fill('검토 초안');await editor.getByLabel('입력 포트').selectOption('text');await editor.getByRole('button',{name:'노드 추가'}).click();
 await expect(editor.getByRole('list',{name:'초안 노드'})).toContainText('검토 초안');
 await editor.getByLabel('출발 노드').selectOption('search');await editor.getByLabel('도착 노드').selectOption('new-step');await editor.getByRole('button',{name:'연결 추가'}).click();await expect(editor.getByRole('status')).toContainText('포트');
 expect(await page.locator('[data-purpose="table.log-viewer"]').innerText()).toBe(original);await expect(page.locator('[data-node-id]')).toHaveCount(4);
 await editor.getByRole('button',{name:'초안 초기화'}).click();expect(await output.inputValue()).toBe(before);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
test('model comparison shows observed failure and missing metrics in real Core page',async({page})=>{
 const r=assembleDesign(modelComparisonRequest(comparisonFixture),{include:['standalone']});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 for(const width of [390,1440]){await page.setViewportSize({width,height:900});await page.setContent(r.value.candidates[0].value.standalone);const panels=page.locator('[data-purpose="table.inspector"]');await expect(panels).toHaveCount(2);await expect(panels.nth(0)).toContainText('820 ms');await expect(panels.nth(1)).toContainText('완료 응답 없음');await expect(panels.nth(1)).toContainText('기록 없음');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);}
});
