import {test,expect} from '@playwright/test';
import {assembleComponents} from '../src/service/index.mjs';
import {navigationDrawer,overlayDrawer,overlayPopover} from '../src/platform/families/ehi.mjs';
const config={context:'dashboard',density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp'};
const literal='R&D <태그> "문구" &amp; $&';
const request=(family,mode,explicit)=>({...config,mode,items:[{purpose:family.id,id:'literal-overlay',visual:'family:quiet',variant:family.example.variant,props:family.example.props,content:{...family.example.content,label:literal,...(explicit?{triggerLabel:literal+' 열기'}:{})}}]});
 // Each standalone export is a separate document. Repeated setContent on the same
 // Window clears document listeners but retains the runtime installation guard.
for(const mode of ['light','dark'])for(const family of [navigationDrawer,overlayDrawer,overlayPopover])for(const explicit of [false,true])test('literal overlay '+family.id+' '+mode+' '+(explicit?'explicit':'default'),async({page})=>{
 await page.setViewportSize({width:390,height:900});
  const r=assembleComponents(request(family,mode,explicit));expect(r.ok,JSON.stringify(r.errors)).toBe(true);
  await page.setContent(r.value.standalone);
  const label=explicit?literal+' 열기':'열기: '+literal;
  const trigger=page.getByRole('button',{name:label,exact:true});
  await expect(trigger).toBeVisible();await trigger.click();
  const dialog=page.getByRole('dialog',{name:literal,exact:true});
  await expect(dialog).toBeVisible();await expect(trigger).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');await expect(dialog).toBeHidden();await expect(trigger).toBeFocused();
});
