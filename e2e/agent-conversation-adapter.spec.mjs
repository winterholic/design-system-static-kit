import {test,expect} from '@playwright/test';
import {assembleAgentConversation} from '../src/platform/families/agent-conversation-adapter.mjs';
import {agentFixture,emptyAgent,rejectedAgent} from '../tests/fixtures/agent-run-fixtures.mjs';
test('citation focus, local approval isolation, attachment and no-source states',async({page})=>{
 const r=assembleAgentConversation(agentFixture);expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 for(const width of [390,1440]){
  await page.setViewportSize({width,height:900});await page.setContent(r.value.standalone);
  const feed=page.getByRole('list',{name:'대화 메시지'});await expect(feed).toBeVisible();
  await expect(feed).toContainText('검토 대상.txt · 제공됨');
  const target=page.locator('[data-source-id=s1]');await expect(target).not.toHaveAttribute('open','');
  await feed.getByRole('button',{name:'합성 정책 문서 · 3절'}).click();
  await expect(target).toHaveAttribute('open','');await expect(target.locator('summary')).toBeFocused();
  const step=page.locator('[data-step-id=write]'),preview=step.getByRole('group',{name:'외부 변경 승인 시연'});
  const log=page.locator('[data-purpose="table.log-viewer"]'),original=await log.innerText();
  await preview.getByRole('button',{name:'승인 시연',exact:true}).click();
  await expect(preview.getByRole('status')).toContainText('로컬 승인 선택 · 기록된 상태: 승인 대기');
  await expect(step).toHaveAttribute('data-recorded-state','awaiting');expect(await log.innerText()).toBe(original);
  await preview.getByRole('button',{name:'거부 시연'}).click();await expect(preview.getByRole('status')).toContainText('로컬 거부 선택');
  await preview.getByRole('button',{name:'시연 초기화'}).click();await expect(preview.getByRole('status')).toContainText('선택 없음');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 }
 for(const input of [emptyAgent,rejectedAgent]){
  const result=assembleAgentConversation(input);expect(result.ok,JSON.stringify(result.errors)).toBe(true);await page.setContent(result.value.standalone);
  await expect(page.getByRole('button',{name:'승인 시연',exact:true})).toHaveCount(0);
  if(input===emptyAgent){await expect(page.getByRole('list',{name:'대화 메시지'})).toContainText('연결된 출처 없음');await expect(page.locator('[data-purpose="table.log-viewer"]')).toHaveCount(0);}
 }
});

test('citation return restores the exact origin and step summary preserves recorded counts',async({page})=>{
 const r=assembleAgentConversation(agentFixture);expect(r.ok,JSON.stringify(r.errors)).toBe(true);await page.setViewportSize({width:390,height:900});await page.setContent(r.value.standalone);
 const feed=page.getByRole('list',{name:'대화 메시지'}),citation=feed.getByRole('button',{name:'합성 정책 문서 · 3절'});await citation.click();
 await page.locator('[data-source-id=s1]').getByRole('button',{name:'인용으로 돌아가기'}).click();await expect(citation).toBeFocused();
 const overview=page.getByRole('list',{name:'실행 단계 상태별 개수'});await expect(overview.locator('[data-summary-state=awaiting]')).toHaveText('승인 대기 1개');await expect(overview.locator('[data-summary-state=completed]')).toBeVisible();
 await page.locator('[data-step-id=write]').getByRole('button',{name:'승인 시연',exact:true}).click();await expect(overview.locator('[data-summary-state=awaiting]')).toHaveText('승인 대기 1개');
});
