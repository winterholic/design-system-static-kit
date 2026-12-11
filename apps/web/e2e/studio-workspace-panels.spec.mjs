import {test,expect} from '@playwright/test';

for(const width of [390,1280]){
  test('Studio workspace preserves one exact preview and panel state at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:844});
    const optionRequests=[],previewRequests=[];
    page.on('request',req=>{
      const url=new URL(req.url());
      if(url.pathname==='/api/studio/option-availability')optionRequests.push(url.href);
      if(url.pathname==='/platform/render'&&url.searchParams.get('part')==='svg')previewRequests.push(url.href);
    });
    await page.goto('/studio/assemble?purpose=work-dashboard&step=swap&device=390');
    const workspace=page.getByTestId('studio-workspace');
    const preview=page.getByTestId('swap-preview');
    const controls=page.getByTestId('swap-controls');
    const inspector=workspace.getByRole('complementary',{name:'검사 및 추천 근거'});
    await expect(preview.locator('img')).toHaveCount(1);
    await expect(preview.locator('img')).toBeVisible();
    await expect.poll(()=>preview.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    const initialRequest=await preview.getAttribute('data-request');
    const initialUrl=page.url();
    const initialImages=previewRequests.length;
    if(width<1000){
      await expect(inspector).toBeHidden();
      await workspace.getByRole('button',{name:'재료 설정 접기'}).click();
      await expect(controls).toBeHidden();
      await workspace.getByRole('button',{name:'검사 근거 열기'}).click();
      await expect(inspector).toBeVisible();
      await workspace.getByRole('button',{name:'재료 설정 열기'}).click();
      await expect(controls).toBeVisible();
    }else{
      await expect(inspector).toBeVisible();
      const positions=await workspace.evaluate(el=>['#studio-swap-materials','#studio-swap-preview','#studio-swap-inspector'].map(selector=>el.querySelector(selector).getBoundingClientRect().left));
      expect(positions[0]).toBeLessThan(positions[1]);
      expect(positions[1]).toBeLessThan(positions[2]);
    }
    expect(page.url()).toBe(initialUrl);
    expect(await preview.getAttribute('data-request')).toBe(initialRequest);
    expect(optionRequests).toHaveLength(0);
    expect(previewRequests).toHaveLength(initialImages);
    await preview.getByRole('link',{name:'데스크톱 1280'}).click();
    await expect(preview.locator('img')).toHaveAttribute('width','1280');
    expect(await preview.getAttribute('data-request')).toBe(initialRequest);
    await page.getByRole('link',{name:'콘텐츠 수정으로'}).click();
    await expect(page).toHaveURL(/step=content/);
    const content=page.getByTestId('content-preview');
    await expect(content.locator('img')).toHaveCount(1);
    expect(await content.getAttribute('data-request')).toBe(initialRequest);
    await content.getByRole('link',{name:'모바일 390'}).click();
    await expect(content.locator('img')).toHaveAttribute('width','390');
    await page.getByRole('link',{name:'내보내기로'}).click();
    await expect(page).toHaveURL(url=>url.searchParams.get('step')==='export'&&url.searchParams.get('device')==='390');
    await expect(page.getByTestId('downloads')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
