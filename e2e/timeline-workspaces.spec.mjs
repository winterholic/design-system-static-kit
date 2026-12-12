import {test,expect} from '@playwright/test';
import {assembleTimeline} from '../src/platform/families/timeline-adapter.mjs';
import {projectTimeline,reservationTimeline,mediaTimeline,emptyTimeline} from '../tests/fixtures/timeline-fixtures.mjs';
test('timeline domains: real lengths, keyboard detail, conflicts and narrow list',async({page})=>{
 for(const [input,selected,issue] of [[projectTimeline,'build','선행 종료 전 시작'],[reservationTimeline,'r2','자원 예약 충돌'],[mediaTimeline,'demo','트랙 겹침']]){
  const r=assembleTimeline(input,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
  await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
  const region=page.getByRole('region',{name:'시간축 작업 공간'}),detail=page.getByRole('region',{name:'선택 구간 상세'});
  await expect(region.locator('[data-interval-id]')).toHaveCount(input.intervals.length);
  const button=region.locator('[data-interval-id='+selected+']');await button.focus();await button.press('Enter');await expect(button).toHaveAttribute('aria-pressed','true');await expect(detail.getByRole('list',{name:'검토 필요 항목'})).toContainText(issue);
  const rect=await button.evaluate(el=>({width:el.getBoundingClientRect().width,parent:el.parentElement.getBoundingClientRect().width}));const interval=input.intervals.find(x=>x.id===selected);expect(Math.abs(rect.width/rect.parent-(interval.end-interval.start)/input.duration)).toBeLessThan(.01);
  if(input.kind==='media'){const range=page.getByRole('slider',{name:'재생 위치'});await range.focus();await range.press('End');await expect(range).toHaveAttribute('aria-valuetext','02:00');await expect(region.locator('.timeline-playhead').first()).toHaveCSS('left',await region.locator('.timeline-lanes').first().evaluate(el=>el.clientWidth+'px'));}
  await page.setViewportSize({width:390,height:844});await expect(region.locator('.timeline-axis')).not.toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 }
 const r=assembleTimeline(emptyTimeline);expect(r.ok).toBe(true);await page.setContent(r.value.standalone);await expect(page.getByRole('region',{name:'시간축 작업 공간'}).getByText('등록된 구간 없음')).toHaveCount(3);
});
