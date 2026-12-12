import {test,expect} from '@playwright/test';
import {assembleDesign} from '../src/service/index.mjs';
import {agentRunPageRequest} from '../src/platform/families/agent-run-evidence.mjs';
import {agentFixture,rejectedAgent,failedAgent,emptyAgent} from '../tests/fixtures/agent-run-fixtures.mjs';
test('recorded agent runs show correct evidence and states without page overflow',async({page})=>{
 for(const [input,label] of [[agentFixture,'승인 대기'],[rejectedAgent,'거부'],[failedAgent,'실패'],[emptyAgent,'연결된 출처 없음']]){
  const r=assembleDesign(agentRunPageRequest(input),{include:['standalone']});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:900});await page.setContent(r.value.candidates[0].value.standalone);
   const evidence=page.locator('[data-purpose="table.inspector"]').nth(1);await expect(evidence).toContainText(label);
   await expect(page.locator('[data-purpose="table.log-viewer"]')).toHaveCount(input.events.length?1:0);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
 }
});
