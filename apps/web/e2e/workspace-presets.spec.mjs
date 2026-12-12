import {test,expect} from '@playwright/test';
import {assembleDesign,compileBlueprint} from '@winterholic/design-system-static-kit/service';
test('Studio workspace selects real heterogeneous Core panels and exact export',async({page,request})=>{
 await page.goto('/studio/assemble');await page.getByRole('link',{name:'전문 작업 공간',exact:true}).click();
 for(const [scenario,label] of [['timeout','응답 시간 초과'],['success','응답 성공'],['pending','응답 대기'],['ide','개발 작업대']]){
  await page.getByRole('link',{name:label,exact:true}).click();
  const result=page.getByTestId('workspace-result');await expect(result).toBeVisible();
  const expected=({timeout:'시간 초과',success:'성공',pending:'응답 대기',ide:'3'})[scenario];
  await expect.poll(async()=>JSON.parse(await result.getAttribute('data-request')).content.kpis[0].value).toBe(expected);
  await page.getByRole('link',{name:'다크',exact:true}).click();
  await expect.poll(async()=>{const value=JSON.parse(await result.getAttribute('data-request'));return [value.mode,value.components[0].id,value.content.kpis[0].value]}).toEqual(['dark',scenario==='ide'?'ide-files':'api-request',({timeout:'시간 초과',success:'성공',pending:'응답 대기',ide:'3'})[scenario]]);
  const input=JSON.parse(await result.getAttribute('data-request'));expect(input.mode).toBe('dark');expect(input.components.length).toBe(scenario==='pending'?2:3);
  const htmlUrl=await page.getByTestId('workspace-html').getAttribute('href'),blueprintUrl=await page.getByTestId('workspace-blueprint').getAttribute('href');
  const html=await request.get(htmlUrl),bp=await request.get(blueprintUrl);expect(html.ok()).toBe(true);expect(bp.ok()).toBe(true);
  const live=assembleDesign(input,{include:['standalone','blueprint']});expect(live.ok,JSON.stringify(live.errors)).toBe(true);
  const output=live.value.candidates[0].value;expect(await html.text()).toBe(output.standalone);expect(await bp.json()).toEqual(output.blueprint);
  const replay=compileBlueprint(await bp.json(),{include:['html']});expect(replay.ok).toBe(true);expect(replay.value.html).toBe(output.standalone);
  const doc=await page.context().newPage();await doc.setViewportSize({width:390,height:844});await doc.goto(await page.getByRole('link',{name:'실제 HTML 열기'}).getAttribute('href'));
  if(scenario==='ide'){await expect(doc.locator('[data-purpose="table.tree"]')).toHaveCount(1);await expect(doc.locator('[data-purpose="table.diff"]')).toHaveCount(1);}else await expect(doc.locator('[data-purpose="table.inspector"]')).toHaveCount(2);await expect(doc.locator('[data-purpose="table.log-viewer"]')).toHaveCount(scenario==='pending'?0:1);expect(await doc.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);await doc.close();
 }
 await page.goto('/studio/workspaces?scenario=bad');await expect(page.getByTestId('workspace-invalid')).toBeVisible();await expect(page.getByTestId('workspace-html')).toHaveCount(0);
});
