import {test,expect} from '@playwright/test';
import {assembleAgentConversation} from '../src/platform/families/agent-conversation-adapter.mjs';
import {branchingAgent} from '../tests/fixtures/agent-run-fixtures.mjs';
test('branch and join graph: true edges, keyboard node inspection and narrow reading order',async({page})=>{
 const r=assembleAgentConversation(branchingAgent,{mode:'dark'});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:1440,height:900});await page.setContent(r.value.standalone);
 const graph=page.getByRole('region',{name:'실행 그래프'}),inspector=page.getByRole('region',{name:'선택 노드 상세'});
 await expect(graph.locator('[data-edge-from]')).toHaveCount(4);
 const edges=await graph.locator('[data-edge-from]').evaluateAll(els=>els.map(e=>[e.dataset.edgeFrom,e.dataset.edgeTo]));expect(edges).toEqual([['search','check'],['search','draft'],['check','write'],['draft','write']]);
 const check=graph.locator('[data-node-id=check]');await check.focus();await check.press('Enter');
 await expect(inspector).toContainText('기록된 상태: 실패');await expect(inspector).toContainText('외부 변경');await expect(check).toHaveAttribute('aria-pressed','true');
 await inspector.getByRole('button',{name:'단계 기록으로 이동'}).click();await expect(page.locator('[data-step-id=check]')).toBeFocused();await expect(page.locator('[data-step-id=check] details')).toHaveAttribute('open','');
 const write=graph.locator('[data-node-id=write]');await write.click();await expect(inspector).toContainText('정책 검토, 초안 작성');await expect(inspector).toContainText('기록된 상태: 대기');await expect(page.getByRole('button',{name:'승인 시연',exact:true})).toHaveCount(0);
 await page.setViewportSize({width:390,height:844});await expect(graph.locator('svg')).not.toBeVisible();
 const nodes=await graph.locator('[data-node-id]').evaluateAll(els=>els.map(e=>({id:e.dataset.nodeId,y:e.getBoundingClientRect().top})));expect(nodes.map(n=>n.id)).toEqual(['search','check','draft','write']);expect(nodes.every((n,i)=>!i||n.y>nodes[i-1].y)).toBe(true);
 await expect(graph.locator('[data-node-id=write]')).toContainText('선행: 정책 검토, 초안 작성');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
