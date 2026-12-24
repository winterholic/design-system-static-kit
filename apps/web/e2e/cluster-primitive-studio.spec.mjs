import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {renderClusterPrimitive} from '../features/platform/cluster-primitive-studio.mjs';
test('Cluster selected legacy pattern handoff, exact Core output and actual width control',async({page})=>{
 await page.goto('/components/layout-primitive%3Acluster');
 await page.getByTestId('cluster-primitive-studio-handoff').click();
 await expect(page).toHaveURL(/\/studio\/layout-primitives/);
 await page.getByRole('link',{name:'태그 나열',exact:true}).click();
 await page.getByRole('link',{name:'다크',exact:true}).click();
 const preview=page.getByTestId('cluster-primitive-preview');
 const r=renderClusterPrimitive({kind:'tags',mode:'dark'});expect(r.ok).toBe(true);
 await expect(preview).toHaveAttribute('srcdoc',r.html);
 await expect(page.frameLocator('[data-testid=cluster-primitive-preview]').locator('.kit-tags[data-variant=chips] ul li')).toHaveCount(7);
 for(const width of [320,1280,390]){
  await page.getByRole('button',{name:width+'px',exact:true}).click();
  await expect(preview).toHaveAttribute('width',String(width));
  await expect(preview).toHaveAttribute('srcdoc',r.html);
 }
 const download=page.waitForEvent('download');await page.getByTestId('layout-primitive-export-bundle').click();const d=await download;
 expect(JSON.parse(await readFile(await d.path(),'utf8')).files).toEqual({...r.files,'request.json':JSON.stringify(r.request,null,2)+'\n'});
 await page.goto('/studio/layout-primitives?kind=unknown');
 await expect(page.getByTestId('cluster-primitive-invalid')).toBeVisible();
 await expect(preview).toHaveCount(0);
});
