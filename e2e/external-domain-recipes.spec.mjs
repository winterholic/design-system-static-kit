import {test,expect} from '@playwright/test';import {assembleExternalStudy,EXTERNAL_STUDY_DOMAIN_PRESETS} from '../src/service/index.mjs';
for(const p of EXTERNAL_STUDY_DOMAIN_PRESETS)for(const mode of ['light','dark'])test('domain '+p.id+' '+mode,async({page},info)=>{
 const r=assembleExternalStudy({version:1,preset:p.id,mode});expect(r.ok,JSON.stringify(r.errors)).toBe(true);
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const width of [390,1280]){await page.setViewportSize({width,height:900});await page.setContent(r.value.standalone);
 const root=page.locator('.ext-domain');await expect(root.locator('[data-ext-domain-material]')).toHaveCount(3);await expect(root.locator('[data-purpose="card.kpi"]')).toHaveCount(2);await expect(page.locator('iframe')).toHaveCount(0);
 if(p.id==='domain:developer-review'){await root.getByRole('button',{name:'Checks',exact:true}).click();await expect(root.locator('#ext-dock-output')).toHaveText('Checks');await root.getByRole('button',{name:'Replay sequence'}).click();await expect(root.locator('[data-ext-wait]')).toHaveCount(0);}
 if(p.id==='domain:agent-review'){await root.getByLabel('Preview state').selectOption('complete');await expect(root.locator('#ext-signal-result')).toHaveText('complete');await root.getByLabel('Completion').focus();await page.keyboard.press('End');await expect(root.locator('#ext-gauge-value')).toHaveText('100%');}
 if(p.id==='domain:operations-review'){await root.getByLabel('Preview state').selectOption('error');await expect(root.locator('#ext-signal-result')).toHaveText('error');await root.getByRole('option',{name:'Alpha',exact:true}).focus();await page.keyboard.press('a');await expect(root.locator('.ext-behavior output')).toHaveText('Alpine');}
 if(p.id==='domain:design-review'){await root.locator('#ext-lens-x').focus();await page.keyboard.press('End');await expect(root.locator('#ext-lens-ring')).toHaveAttribute('cx','212');const n=root.locator('[data-ext-cloud="0"]'),before=await n.getAttribute('transform');await root.locator('#ext-cloud-yaw').focus();await page.keyboard.press('End');expect(await n.getAttribute('transform')).not.toBe(before);}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:info.outputPath(width+'.png')});}
});
