import {test,expect} from '@playwright/test';
import {assembleComponents} from '../src/service/index.mjs';
const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const items=['a','b'].map(id=>({purpose:'purpose:table.tree',id:'tree-'+id,visual:'family:quiet',content:{title:'Tree '+id,items:[{id:'root',label:'Root'},{id:'child',parent:'root',label:'Child'},{id:'other',label:'Other'}]}}));
const layouts=['horizontal','vertical'].map(direction=>({component:'component:resizable-panel',props:{id:'panel-'+direction,direction,value:50,first:'First',second:'Second'}}));
for(const mode of ['light','dark'])test('workspace tree focus and panel drag lifecycle '+mode,async({page})=>{
 const r=assembleComponents({...config,mode,items,layouts});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.setViewportSize({width:390,height:900});await page.setContent(r.value.standalone);
 const tree=page.getByRole('tree',{name:'Tree a'}),otherTree=page.getByRole('tree',{name:'Tree b'}),root=tree.getByRole('treeitem',{name:'Root'}),child=tree.getByRole('treeitem',{name:'Child'}),other=tree.getByRole('treeitem',{name:'Other'});
 const sole=async item=>{await expect(item).toHaveAttribute('tabindex','0');await expect(tree.locator('[role=treeitem][tabindex="0"]')).toHaveCount(1);};
 await other.click();await sole(other);await other.press('Home');await expect(root).toBeFocused();await sole(root);
 await root.press('ArrowRight');await expect(root).toHaveAttribute('aria-expanded','true');await root.press('ArrowRight');await expect(child).toBeFocused();await sole(child);
 await child.press('Shift+ArrowDown');await expect(child).toBeFocused();await root.click();await sole(root);await expect(tree.locator('[role=group]')).toBeHidden();
 await expect(tree.locator('[role=group] [role=treeitem]')).toHaveAttribute('tabindex','-1');await expect(otherTree.getByRole('treeitem',{name:'Root'})).toHaveAttribute('tabindex','0');
 const horizontal=page.locator('#panel-horizontal'),vertical=page.locator('#panel-vertical'),h=horizontal.getByRole('separator'),v=vertical.getByRole('separator');
 await h.press('Home');await expect(h).toHaveAttribute('aria-valuenow','15');await h.press('End');await expect(h).toHaveAttribute('aria-valuenow','85');await h.press('Shift+ArrowLeft');await expect(h).toHaveAttribute('aria-valuenow','85');
 await v.press('ArrowDown');await expect(v).toHaveAttribute('aria-valuenow','55');await v.press('ArrowUp');await expect(v).toHaveAttribute('aria-valuenow','50');
 const dispatch=async (type,id,where='handle',fraction=.4)=>horizontal.evaluate((host,{type,id,where,fraction})=>{const rect=host.getBoundingClientRect(),target=where==='handle'?host.querySelector('[data-resizable-handle]'):document;target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,isPrimary:true,button:0,clientX:rect.left+rect.width*fraction,clientY:rect.top+10}));},{type,id,where,fraction});
 await dispatch('pointerdown',17);await dispatch('pointermove',18,'document',.2);await expect(h).toHaveAttribute('aria-valuenow','85');
 await dispatch('pointermove',17,'document',.4);await expect(h).toHaveAttribute('aria-valuenow','40');await dispatch('pointercancel',17,'document');
 await dispatch('pointermove',17,'document',.8);await expect(h).toHaveAttribute('aria-valuenow','40');
 for(const name of ['blur','pagehide']){await dispatch('pointerdown',19);await page.evaluate(name=>window.dispatchEvent(new Event(name)),name);await dispatch('pointermove',19,'document',.7);await expect(h).toHaveAttribute('aria-valuenow','40');}
 await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await dispatch('pointerdown',20);await dispatch('pointermove',20,'document',.6);await dispatch('pointerup',20,'document');await expect(h).toHaveAttribute('aria-valuenow','60');await expect(v).toHaveAttribute('aria-valuenow','50');
});
