import {test,expect} from '@playwright/test';
import {assembleServiceTopology} from '../src/platform/families/service-topology-adapter.mjs';
import {serviceTopologyFixture,isolatedTopology} from '../tests/fixtures/service-topology-fixtures.mjs';
test('service topology shows cycles, unknown links and keyboard inspection without inferring health',async({page})=>{
 const r=assembleServiceTopology(serviceTopologyFixture,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const graph=page.getByRole('region',{name:'서비스 의존 그래프'}),info=page.getByRole('region',{name:'선택 서비스 상세'});
 await expect(graph.locator('[data-service-id]')).toHaveCount(5);
 await expect(graph.getByText('순환 연결 그룹')).toHaveCount(1);
 await expect(graph.locator('[data-group-from]')).toHaveCount(3);
 await expect(graph.locator('[data-group-from].is-unknown')).toHaveCount(1);
 const node=graph.locator('[data-service-id=stock]');await node.focus();await node.press('Enter');
 await expect(node).toHaveAttribute('aria-pressed','true');await expect(info.getByRole('status')).toHaveText('관측 상태: 장애');
 await expect(info.getByRole('list',{name:'전체 연결 기록'})).toContainText('재고 서비스 → 주문 서비스');
 await graph.locator('[data-service-id=queue]').click();await expect(info.getByRole('status')).toHaveText('관측 상태: 관측 없음');
 await page.setViewportSize({width:390,height:844});await expect(graph.locator('svg')).not.toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const empty=assembleServiceTopology(isolatedTopology);expect(empty.ok).toBe(true);await page.setContent(empty.value.standalone);await expect(page.getByRole('list',{name:'전체 연결 기록'})).toContainText('연결 기록 없음');
});
