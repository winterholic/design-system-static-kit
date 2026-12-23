import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import * as core from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from '../features/platform/material-library.mjs';

test('selected palette detail shows original candidates, color traits, context, rights and role mapping',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/materials/palettes/zinc-minimal?mode=dark');
  const metadata=page.getByTestId('palette-metadata');
  await expect(metadata).toBeVisible();
  await expect(metadata).toContainText('선택한 팔레트 메타데이터');
  await expect(metadata).toContainText('#82647A');
  await expect(metadata).toContainText('H');
  await expect(metadata).toContainText('C');
  await expect(metadata).toContainText('L');
  await expect(metadata).toContainText('역할');
  await expect(metadata).toContainText('중립');
  await expect(page).toHaveURL(/zinc-minimal\?mode=dark/);
  expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
  await page.setViewportSize({width:1280,height:900});
  await expect(metadata).toBeVisible();
  await expect(page.getByText(/출처:.*권리:.*internal/)).toBeVisible();
});

test('palette library searches and filters 210 records with 24 visible cards and URL-restored pagination',async({page})=>{
  const corePalettes=listAllMaterials(core.listPlatformMaterials,'palette').map(row=>{
    const detail=core.getPlatformMaterial({id:row.id});
    const metadata=core.getPaletteMetadata({id:row.id});
    if(!detail.ok||!metadata.ok) throw new Error(`Core palette lookup failed: ${row.id}`);
    return {...detail.value,saturation:metadata.value.saturation.class};
  });
  const composite=corePalettes.filter(p=>{
    const text=`${p.label} ${p.id} ${(p.tags??[]).join(' ')} ${(p.contexts??[]).join(' ')}`.toLowerCase();
    const group=p.tags?.find(t=>t.startsWith('group:'))?.slice(6)??p.tags?.find(t=>t.startsWith('family:'))?.slice(7)??'other';
    return text.includes('blue')&&group==='blue-cyan'&&p.tone==='mid'&&(p.contexts??[]).includes('any');
  });
  const balancedCoreIds=composite.filter(p=>p.saturation==='balanced').map(p=>p.id.replace(/^palette:/,''));
  const vividCoreIds=composite.filter(p=>p.saturation==='vivid').map(p=>p.id.replace(/^palette:/,''));
  expect(corePalettes).toHaveLength(210);
  expect(balancedCoreIds).toHaveLength(20);
  expect(vividCoreIds).toHaveLength(0);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/materials/palettes?tab=library&q=blue&group=blue-cyan&tone=mid&saturation=vivid&context=any&page=1');
  await expect(page.getByLabel('검색')).toHaveValue('blue');
  await expect(page.getByLabel('색상 계열')).toHaveValue('blue-cyan');
  await expect(page.getByLabel('밝기')).toHaveValue('mid');
  await expect(page.getByLabel('채도')).toHaveValue('vivid');
  await expect(page.getByLabel('사용 맥락')).toHaveValue('any');
  const restoredCount=await page.getByTestId('palette-list').locator(':scope > li').count();
  expect(restoredCount).toBe(0);
  await expect(page.getByText('조건에 맞는 팔레트가 없습니다.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('검색')).toHaveValue('blue');
  await expect(page.getByLabel('채도')).toHaveValue('vivid');
  await expect(page.getByTestId('palette-list').locator(':scope > li')).toHaveCount(restoredCount);
  await page.getByLabel('채도').selectOption('balanced');
  await expect(page).toHaveURL(/q=blue.*group=blue-cyan.*tone=mid.*saturation=balanced.*context=any/);
  await expect(page.getByTestId('palette-list').locator(':scope > li')).toHaveCount(20);
  await expect(page.getByTestId('palette-list').locator(':scope > li > a[data-palette]').first()).toHaveAttribute('data-palette',balancedCoreIds[0]);
  expect(await page.getByTestId('palette-list').locator(':scope > li > a[data-palette]').evaluateAll(links=>links.map(link=>link.getAttribute('data-palette')))).toEqual(balancedCoreIds);
  await page.reload();
  await expect(page.getByLabel('채도')).toHaveValue('balanced');
  await expect(page.getByTestId('palette-list').locator(':scope > li')).toHaveCount(20);
  await page.goto('/materials/palettes');
  await expect(page.getByRole('tab',{name:'팔레트 라이브러리'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByTestId('palette-list').locator(':scope > li')).toHaveCount(24);
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByLabel('색상 계열').selectOption({index:1});
  await expect(page.getByTestId('palette-list').locator(':scope > li').first()).toBeVisible();
  await page.getByLabel('색상 계열').selectOption('');
  await page.getByLabel('밝기').selectOption('mid');
  await page.getByLabel('채도').selectOption('vivid');
  await page.getByLabel('사용 맥락').selectOption({label:'범용'});
  await expect(page).toHaveURL(/context=any/);
  await page.getByLabel('검색').fill('blue');
  const searched=await page.getByTestId('palette-list').locator(':scope > li').count();
  expect(searched).toBeGreaterThan(0);
  expect(searched).toBeLessThanOrEqual(24);
  await page.getByLabel('검색').fill('');
  await page.getByLabel('밝기').selectOption('');
  await page.getByLabel('채도').selectOption('');
  await page.getByLabel('사용 맥락').selectOption('');
  const firstPalette=page.getByTestId('palette-list').locator(':scope > li > a[data-palette]').first();
  const pageOne=await firstPalette.getAttribute('data-palette');
  expect(pageOne).toBeTruthy();
  await page.getByRole('button',{name:'다음'}).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(firstPalette).not.toHaveAttribute('data-palette',pageOne);
  const pageTwo=await firstPalette.getAttribute('data-palette');
  expect(pageTwo).toBeTruthy();
  await page.goBack();
  await expect(page).toHaveURL(/page=1/);
  await expect(page.getByTestId('palette-list').locator(':scope > li')).toHaveCount(24);
  await expect(firstPalette).toHaveAttribute('data-palette',pageOne);
  await page.goForward();
  await expect(page).toHaveURL(/page=2/);
  await expect(firstPalette).toHaveAttribute('data-palette',pageTwo);
  expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
});

test('saturation results follow Core classes after searching records whose groups imply another class',async({page})=>{
  await page.goto('/materials/palettes?tab=library&q=zinc&saturation=balanced');
  await expect(page.getByLabel('채도')).toHaveValue('balanced');
  await expect(page.getByTestId('palette-list').locator('[data-palette="zinc-minimal"]')).toBeVisible();
  await expect(page).toHaveURL(/q=zinc.*saturation=balanced/);
  await page.goto('/materials/palettes?tab=library&q=aegean&saturation=balanced');
  await expect(page.getByTestId('palette-list').locator('[data-palette="aegean-sea"]')).toBeVisible();
  await page.getByLabel('채도').selectOption('neutral');
  await expect(page).toHaveURL(/saturation=neutral/);
  await expect(page.getByLabel('채도')).toHaveValue('neutral');
  await expect(page.getByTestId('palette-list').locator('[data-palette="aegean-sea"]')).toHaveCount(0);
  await page.goto('/materials/palettes?tab=library&q=graphite&saturation=neutral');
  await expect(page.getByTestId('palette-list').locator('[data-palette="graphite-mono"]')).toBeVisible();
  await page.goto('/materials/palettes?tab=library&q=alabaster&saturation=soft');
  await expect(page.getByLabel('채도')).toHaveValue('soft');
  await expect(page.getByTestId('palette-list').locator('[data-palette="alabaster-pure"]')).toBeVisible();
});

test('selection compares 25 Core proposals, renders only the selected pair, and carries mode into tokens and Studio',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.goto('/materials/palettes');
  const card=page.getByTestId('palette-list').locator(':scope > li').first().locator('a');
  const chosen=await card.getAttribute('data-palette');
  await card.click();
  await expect(page).toHaveURL(new RegExp(`palette=${chosen}`));
  await expect(page.getByRole('tab',{name:'서브토큰 세트'})).toHaveAttribute('aria-selected','true');
  const proposed=core.proposeSubtokenSets({palette:`palette:${chosen}`});
  expect(proposed.ok).toBe(true);
  const ranked=[...proposed.value.candidates].sort((a,b)=>a.rank-b.rank);
  const rows=page.getByTestId('set-list').locator(':scope > li');
  await expect(rows).toHaveCount(ranked.length);
  expect(await rows.evaluateAll(items=>items.map(item=>item.getAttribute('data-set')))).toEqual(ranked.map(row=>row.set.replace(/^subtoken-set:/,'')));
  expect(await rows.evaluateAll(items=>items.map(item=>Number(item.getAttribute('data-rank'))))).toEqual(ranked.map(row=>row.rank));
  expect(await page.getByTestId('rejected-sets').locator(':scope > ul > li').count()).toBe(proposed.value.rejected.length);
  expect(ranked.length+proposed.value.rejected.length).toBe(25);
  await expect(page).toHaveURL(/browse=1/);
  await expect(page.getByTestId('token-preview')).toHaveCount(0);
  await expect(page.getByTestId('color-core-layers')).toHaveCount(0);
  const standardSample=page.locator('[data-set="standard"]').getByTestId('set-color-sample');
  await expect(standardSample.getByRole('img')).toBeVisible();
  const lightInfo=await standardSample.evaluate(el=>getComputedStyle(el).getPropertyValue('--kit-info').trim());
  expect(lightInfo).not.toBe('');
  const roles=page.locator('[data-set="standard"]').getByTestId('set-role-swatches');
  const expectedVars=ranked.find(row=>row.set==='subtoken-set:standard').modes.light.vars;
  await expect(roles.locator('[data-role="--kit-action"]')).toHaveAttribute('data-value',expectedVars['--kit-action']);
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByRole('button',{name:'다크'}).click();
  await expect(page).toHaveURL(/mode=dark/);
  expect(await standardSample.evaluate(el=>getComputedStyle(el).getPropertyValue('--kit-info').trim())).not.toBe(lightInfo);
  await expect(page.getByTestId('token-preview')).toHaveCount(0);
  await expect(roles.locator('[data-role="--kit-action"]')).toHaveAttribute('data-value',ranked.find(row=>row.set==='subtoken-set:standard').modes.dark.vars['--kit-action']);
  await page.locator('[data-set="standard"]').getByRole('link',{name:'이 세트 미리보기'}).click();
  await expect(page).toHaveURL(/set=standard/);
  await expect(page).not.toHaveURL(/browse=1/);
  await expect(page.getByTestId('token-preview')).toHaveAttribute('data-color-source','core');
  expect(await page.getByTestId('set-list').evaluate(el=>!!(el.compareDocumentPosition(document.querySelector('[data-testid="token-preview"]'))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.getByRole('tab',{name:'전체 색상 토큰'}).click();
  await expect(page).toHaveURL(/tab=tokens/);
  await expect(page.getByTestId('color-token-list')).toBeVisible();
  expect(await page.getByTestId('color-token-list').locator('li').count()).toBeGreaterThan(0);
  const action = await page.getByTestId('token-preview').evaluate(el=>getComputedStyle(el).getPropertyValue('--kit-action'));
  expect(action.trim()).not.toBe('');
  await expect(page.getByRole('link',{name:'Studio 시작'})).toHaveAttribute('href',/palette=.*set=.*mode=dark/);
  expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
});

test('clicking a palette card opens its selected Core metadata without hiding the legacy direct detail route',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.goto('/materials/palettes');
  await expect(page.getByTestId('palette-metadata')).toHaveCount(0);
  const card=page.getByTestId('palette-list').locator(':scope > li > a[data-palette]').first();
  const chosen=await card.getAttribute('data-palette');
  const label=await card.locator('strong').innerText();
  await card.click();
  await expect(page).toHaveURL(new RegExp(`palette=${chosen}.*tab=sets`));
  const metadata=page.getByTestId('palette-metadata');
  await expect(metadata).toBeVisible();
  await expect(metadata).toContainText('선택한 팔레트 메타데이터');
  await expect(page.getByRole('heading',{name:`${label}와 서브토큰 세트`})).toBeVisible();
  await page.getByRole('tab',{name:'팔레트 라이브러리'}).click();
  await expect(page.getByTestId('palette-metadata')).toHaveCount(0);
  await page.getByRole('tab',{name:'서브토큰 세트'}).click();
  await expect(page.getByTestId('palette-metadata')).toBeVisible();
  await page.goto('/materials/palettes/zinc-minimal?mode=dark');
  await expect(page.getByTestId('palette-metadata')).toBeVisible();
  await expect(page).toHaveURL(/zinc-minimal\?mode=dark/);
});

test('selected palette role mappings stay complete and readable at every layout width',async({page})=>{
  const response=await page.goto('/materials/color?palette=static-kit&set=wellness-calm&mode=light&tab=sets&page=1');
  expect(response).not.toBeNull();
  const serverHtml=await response.text();
  const metadataStart=serverHtml.indexOf('data-testid="palette-metadata"');
  expect(metadataStart).toBeGreaterThanOrEqual(0);
  const metadataEnd=serverHtml.indexOf('</section>',metadataStart);
  expect(metadataEnd).toBeGreaterThan(metadataStart);
  const serverPanelHtml=serverHtml.slice(metadataStart,metadataEnd);
  const ssrSmallText=[...serverPanelHtml.matchAll(/<small>([\s\S]*?)<\/small>/g)].map(([,text])=>text.replace(/<!-- -->/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>'));
  const ssrHclRows=ssrSmallText.filter(text=>/^H (?:—|[\d.]+°) · C [\d.]+ · L [\d.]+$/.test(text));
  expect(ssrHclRows).toHaveLength(7);
  const coreMetadata=core.getPaletteMetadata({id:'palette:static-kit'});
  if(!coreMetadata.ok) throw new Error(coreMetadata.errors.map(error=>error.message).join('; '));
  const metadata=page.getByTestId('palette-metadata');
  await expect(metadata).toBeVisible();
  const candidates=metadata.locator('[data-testid="palette-trait"]');
  await expect(candidates).toHaveCount(4);
  const candidateKeys=['brand','secondary','accent','neutral'];
  for(const width of [320,360,390,768,1024,1280,1440,1600]){
    await page.setViewportSize({width,height:900});
    await expect(metadata).toBeVisible();
    for(const [index,candidate] of (await candidates.all()).entries()){
      const roleList=candidate.getByRole('list');
      await expect(roleList).toBeVisible();
      await expect(roleList.getByRole('listitem')).toHaveText(coreMetadata.value.candidates[candidateKeys[index]].roles);
      expect(await roleList.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
      for(const item of await roleList.getByRole('listitem').all()) await expect(item).toBeVisible();
    }
    expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
  }
  await metadata.getByText('원색 전체 7개 특성').click();
  const originalColors=metadata.locator('details').first();
  const colorSlots=originalColors.locator(':scope > ul > li');
  await expect(originalColors).toHaveAttribute('open','');
  await expect(colorSlots).toHaveCount(7);
  for(const width of [320,360,390,768,1024,1280,1440,1600]){
    await page.setViewportSize({width,height:900});
    await expect(colorSlots).toHaveCount(7);
    expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
    for(const item of await colorSlots.all()){
      const hcl=item.locator(':scope > small');
      await expect(hcl).toHaveCount(1);
      await expect(hcl).toHaveText(/^H (?:—|[\d.]+°) · C [\d.]+ · L [\d.]+$/);
      await expect(hcl).toBeVisible();
      const slot=await item.locator(':scope > code').innerText();
      const roleList=item.getByRole('list');
      await expect(roleList).toBeVisible();
      await expect(roleList.getByRole('listitem')).toHaveText(coreMetadata.value.roleMapping[slot]);
      expect(await roleList.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight)).toBe(true);
      for(const role of await roleList.getByRole('listitem').all()) await expect(role).toBeVisible();
    }
  }
});

test('changing the selected palette or set changes real assembled color tokens',async({page})=>{
  await page.goto('/materials/color');
  const initial=await page.getByTestId('token-preview').evaluate(el=>getComputedStyle(el).getPropertyValue('--kit-action').trim());
  await page.goto('/materials/color?palette=acid-green&set=standard&tab=tokens');
  await expect(page.getByTestId('token-preview')).toBeVisible();
  const paletteChanged=await page.getByTestId('token-preview').evaluate(el=>getComputedStyle(el).getPropertyValue('--kit-action').trim());
  expect(paletteChanged).not.toBe(initial);
  await expect(page.getByTestId('token-preview')).toHaveAttribute('data-color-source','core');
  await page.goto('/materials/color?palette=acid-green&set=brand-dominant&tab=tokens');
  const setChanged=await page.getByTestId('token-preview').evaluate(el=>getComputedStyle(el).getPropertyValue('--kit-action').trim());
  expect(setChanged).not.toBe(paletteChanged);
});

test('legacy palette detail preserves mode, hash and not-found behavior',async({page,request})=>{
  await page.goto('/materials/palettes/ocean-cool?mode=dark#sets');
  await expect(page).toHaveURL(/\/materials\/palettes\/ocean-cool\?mode=dark#sets/);
  await expect(page.getByRole('button',{name:'다크'})).toHaveAttribute('aria-pressed','true');
  const proposed=core.proposeSubtokenSets({palette:'palette:ocean-cool'});
  expect(proposed.ok).toBe(true);
  await expect(page.getByTestId('set-list').locator(':scope > li')).toHaveCount(proposed.value.candidates.length);
  expect(await page.getByTestId('rejected-sets').locator(':scope > ul > li').count()).toBe(proposed.value.rejected.length);
  expect((await request.get('/materials/palettes/not-a-palette')).status()).toBe(404);
});

test('direct colors use Core validation and custom input stays in its legacy URL',async({page})=>{
  const colors='#0D6E8E #576B7E #6A52C9 #1F7A5C #8F6500 #B13A4F';
  await page.goto(`/materials/palettes/custom?seeds=${encodeURIComponent(colors)}`);
  await expect(page.getByRole('tab',{name:'직접 색상 입력'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByTestId('custom-result')).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByLabel('hex 색상 (공백 또는 쉼표로 구분)').fill('#12345G #223344 #445566');
  await page.getByRole('button',{name:'Core에 제안 요청'}).click();
  await expect(page.getByTestId('custom-error')).toContainText('hex 색으로 읽을 수 없습니다');
});

test('tabs are keyboard reachable and filter state survives browser history',async({page})=>{
  await page.goto('/materials/color');
  const tab=page.getByRole('tab',{name:'팔레트 라이브러리'});
  await tab.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/tab=library/);
  await page.getByLabel('밝기').selectOption('mid');
  await page.getByRole('button',{name:'다음'}).click();
  await page.goBack();
  await expect(page).toHaveURL(/page=1/);
  await expect(page.getByLabel('밝기')).toHaveValue('mid');
  await expect(page.getByRole('tab',{name:'팔레트 라이브러리'})).toHaveAttribute('aria-selected','true');
});


test('legacy direct-input route switches to the selected palette tokens and preserves the selection on submit',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/materials/palettes/custom?palette=acid-green&set=standard&mode=dark');
  await page.getByLabel('hex 색상 (공백 또는 쉼표로 구분)').fill('#0D6E8E #576B7E #6A52C9');
  await page.getByRole('button',{name:'Core에 제안 요청'}).click();
  await expect(page.getByTestId('custom-result')).toBeVisible();
  const query=new URL(page.url()).searchParams;
  expect([query.get('palette'),query.get('set'),query.get('mode')]).toEqual(['acid-green','standard','dark']);
  await page.getByRole('tab',{name:'전체 색상 토큰'}).click();
  await expect(page.getByTestId('token-preview')).toBeVisible();
  const [jsonDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON 내보내기',exact:true}).click()]);
  const [designDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'디자인 토큰 내보내기',exact:true}).click()]);
  const json=JSON.parse(await readFile(await jsonDownload.path(),'utf8'));
  const design=JSON.parse(await readFile(await designDownload.path(),'utf8'));
  expect(Object.fromEntries(Object.entries(design.color).map(([name,token])=>[`--kit-${name}`,token.$value.hex]))).toEqual(json.tokens);
  await expect(page.getByRole('link',{name:'Studio 시작'})).toHaveAttribute('href',/palette=acid-green.*set=standard.*mode=dark/);
});


test('all four color workbench tabs fit within the 360px viewport',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/materials/color?tab=tokens');
  const tabs=page.getByRole('tablist',{name:'색상 작업대 단계'}).getByRole('tab');
  await expect(tabs).toHaveCount(4);
  for(const tab of await tabs.all()){
    const box=await tab.boundingBox();
    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x+box.width).toBeLessThanOrEqual(360);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test('analytics recommendation, Core assembly, exports and Studio keep the same purpose and material request in both modes',async({page,request})=>{
  for(const mode of ['light','dark']){
    await page.goto(`/materials/color?palette=static-kit&set=analytics&mode=${mode}&tab=tokens`);
    const preview=page.getByTestId('token-preview');
    await expect(preview).toBeVisible();
    const serializedRequest=await preview.getAttribute('data-core-request');
    const assemblyRequest=JSON.parse(serializedRequest);
    expect(assemblyRequest).toMatchObject({purpose:'work-dashboard',palette:'palette:static-kit',subtokenSet:'subtoken-set:analytics',mode});
    const coreResponse=await request.post('/api/v1/assemble',{data:{...assemblyRequest,include:['tokens','manifest']}});
    expect(coreResponse.status()).toBe(200);
    const core=await coreResponse.json();
    expect(core.ok).toBe(true);
    const colors=Object.fromEntries(Object.entries(core.value.candidates[0].value.tokens).filter(([,value])=>/^#[0-9a-f]{6}$/i.test(value)));
    expect(colors['--kit-action']).toMatch(/^#[0-9a-f]{6}$/i);
    const renderedColors=await preview.evaluate((element,keys)=>{
      const style=getComputedStyle(element);
      return Object.fromEntries(keys.map(key=>[key,style.getPropertyValue(key).trim()]));
    },Object.keys(colors));
    expect(renderedColors).toEqual(colors);
    const studio=page.getByRole('link',{name:'Studio 시작'});
    await expect(studio).toHaveAttribute('href',new RegExp(`purpose=work-dashboard.*palette=static-kit.*set=analytics.*mode=${mode}`));
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON 내보내기',exact:true}).click()]);
    const json=JSON.parse(await readFile(await download.path(),'utf8'));
    expect(json.assemblyRequest).toEqual(assemblyRequest);
    expect(json.tokens).toEqual(colors);
    const [designDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'디자인 토큰 내보내기',exact:true}).click()]);
    const design=JSON.parse(await readFile(await designDownload.path(),'utf8'));
    expect(design.$extensions['com.static-kit.core-assembly-request']).toEqual(assemblyRequest);
    expect(Object.fromEntries(Object.entries(design.color).map(([name,token])=>[`--kit-${name}`,token.$value.hex]))).toEqual(colors);
  }
});

test('selected palette, set, and mode show Core ramps, five native layers, resolved aliases, and adjusted values',async({page})=>{
  await page.goto('/materials/color?palette=static-kit&set=analytics&mode=dark&tab=tokens');
  const layers=page.getByTestId('color-core-layers');
  await expect(layers.locator('[data-color-layer]')).toHaveCount(5);
  await expect(layers.locator('[data-color-layer="primitive"] [data-ramp-slot="brand"]')).toBeVisible();
  await expect(layers.locator('[data-color-layer="semantic"] [data-token-key="action"]')).toHaveAttribute('data-token-value',/^#[0-9a-f]{6}$/i);
  await expect(layers.locator('[data-color-layer="state"] [data-token-key="actionHover"]')).toBeVisible();
  await expect(layers.locator('[data-color-layer="component"] [data-token-key="button.primary.hover.bg"]')).toBeVisible();
  await expect(layers.locator('[data-color-layer="chart"] [data-token-key="categorical.1"]')).toBeVisible();
  const adjustment=page.getByTestId('color-adjustments');
  await expect(adjustment).toBeVisible();
  const adjustedAction=adjustment.locator('[data-adjusted-role="action"]');
  await expect(adjustedAction).toContainText('#');
  const darkAction=await layers.locator('[data-color-layer="semantic"] [data-token-key="action"]').getAttribute('data-token-value');
  expect(await adjustedAction.getAttribute('data-adjusted-value')).toBe(darkAction);
  const darkBrand=await layers.locator('[data-color-layer="primitive"] [data-ramp-slot="brand"]').getAttribute('data-seed');
  const darkAliases=await page.getByTestId('color-token-list').locator('li').evaluateAll(rows=>rows.map(row=>row.querySelector('code')?.textContent).filter(key=>key==='--kit-action-hover'||key==='--kit-actionHover'));
  expect(darkAliases).toEqual(expect.arrayContaining(['--kit-action-hover','--kit-actionHover']));

  await page.goto('/materials/color?palette=acid-green&set=standard&mode=light&tab=tokens');
  const lightLayers=page.getByTestId('color-core-layers');
  const lightAction=await lightLayers.locator('[data-color-layer="semantic"] [data-token-key="action"]').getAttribute('data-token-value');
  const lightBrand=await lightLayers.locator('[data-color-layer="primitive"] [data-ramp-slot="brand"]').getAttribute('data-seed');
  expect(lightAction).not.toBe(darkAction);
  expect(lightBrand).not.toBe(darkBrand);
});

for (const width of [390,1280]) {
  test(`palette and ranked sets share one workspace at ${width}px`, async ({page})=>{
    await page.setViewportSize({width,height:844});
    await page.goto('/materials/palettes?tab=library&q=ocean');
    await page.getByTestId('palette-list').locator('[data-palette="ocean-cool"]').click();
    const workspace=page.getByTestId('palette-set-workspace');
    await expect(workspace).toBeVisible();
    const inventory=workspace.getByTestId('palette-list');
    const toggle=workspace.getByRole('button',{name:'다른 팔레트 선택'});
    if(width===390){
      await expect(inventory).toBeHidden();
      await toggle.click();
      await expect(inventory).toBeVisible();
    } else {
      await expect(inventory).toBeVisible();
      await expect(toggle).toBeHidden();
      const left=await inventory.boundingBox(),right=await workspace.getByTestId('set-list').boundingBox();
      expect(left.x+left.width).toBeLessThanOrEqual(right.x);
    }
    await expect(workspace.getByLabel('검색')).toHaveValue('ocean');
    await workspace.getByLabel('검색').fill('graphite');
    const other=inventory.locator('[data-palette="graphite-mono"]');
    await expect(other).toBeVisible();
    await other.click();
    await expect(page).toHaveURL(/palette=graphite-mono.*tab=sets/);
    await expect(workspace.getByRole('heading',{name:/서브토큰 세트/}).first()).toBeVisible();
    const coreResult=core.proposeSubtokenSets({palette:'palette:graphite-mono'});
    expect(coreResult.ok).toBe(true);
    await expect(workspace.getByTestId('set-list').locator(':scope > li')).toHaveCount(coreResult.value.candidates.length);
    expect(await page.locator('iframe').count()).toBe(0);
    expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
    await page.goBack();
    await expect(page).toHaveURL(/palette=ocean-cool/);
    await expect(workspace.getByTestId('set-list')).toBeVisible();
  });
}

for(const tab of ['sets','tokens'])test('unknown explicit set is not silently substituted and can recover in '+tab,async({page})=>{
  await page.goto('/materials/color?palette=static-kit&set=nonexistent-set&mode=dark&tab='+tab+'&q=blue&page=2');
  const error=page.getByTestId('set-selection-error');
  await expect(error).toContainText('찾을 수 없습니다');
  await expect(error).toContainText('nonexistent-set');
  await expect(page.getByTestId('token-preview')).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Studio 시작',exact:true})).toHaveCount(0);
  await error.getByRole('link',{name:'호환 세트 다시 선택'}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('tab')==='sets'&&url.searchParams.get('browse')==='1'&&!url.searchParams.has('set')&&url.searchParams.get('mode')==='dark'&&url.searchParams.get('q')==='blue'&&url.searchParams.get('page')==='2');
  await expect(error).toHaveCount(0);
  await expect(page.getByTestId('token-preview')).toHaveCount(0);
  await page.getByTestId('set-list').getByRole('link',{name:'이 세트 미리보기'}).first().click();
  await expect(page.getByTestId('token-preview')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('token-preview')).toHaveCount(0);
});
test('an actual Core rejection shows the original reasons and never assembles a replacement',async({page})=>{
  const palettes=['palette:ocean-cool','palette:acid-green','palette:graphite-mono',...listAllMaterials(core.listPlatformMaterials,'palette').map(row=>row.id)];
  let fixture;
  for(const palette of new Set(palettes)){
    const result=core.proposeSubtokenSets({palette});
    expect(result.ok).toBe(true);
    if(result.value.rejected.length&&result.value.candidates.length){fixture={palette,rejected:result.value.rejected[0]};break;}
  }
  expect(fixture,'registry must supply a real rejected combination').toBeTruthy();
  const {palette,rejected}=fixture;
  await page.goto('/materials/color?'+new URLSearchParams({palette,set:rejected.set,tab:'sets'}));
  const error=page.getByTestId('set-selection-error');
  await expect(error).toContainText('호환되지 않습니다');
  await expect(error).toContainText(rejected.label);
  for(const reason of rejected.reasons)await expect(error).toContainText(reason.message);
  await expect(page.getByTestId('token-preview')).toHaveCount(0);
  await error.getByRole('link',{name:'호환 세트 다시 선택'}).click();
  await expect(page.getByTestId('set-selection-error')).toHaveCount(0);
  await expect(page.getByTestId('token-preview')).toHaveCount(0);
});

test('color token and custom tabs omit unused inventory rows; library restores the complete searchable list',async({page})=>{
  const count=listAllMaterials(core.listPlatformMaterials,'palette').length;
  await page.goto('/materials/color?tab=tokens');
  const workbench=page.getByTestId('color-workbench');
  await expect(workbench).toHaveAttribute('data-inventory-count','0');
  await expect(workbench).toContainText(count+'개 팔레트');
  await expect(page.getByTestId('palette-list')).toHaveCount(0);
  await page.getByRole('tab',{name:'직접 색상 입력'}).click();
  await expect(workbench).toHaveAttribute('data-inventory-count','0');
  await expect(workbench).toContainText(count+'개 팔레트');
  await page.getByRole('tab',{name:'팔레트 라이브러리'}).click();
  await expect(workbench).toHaveAttribute('data-inventory-count',String(count));
  await expect(page.getByTestId('palette-list').locator(':scope > li')).toHaveCount(24);
  await page.getByRole('tab',{name:'전체 색상 토큰'}).click();
  await expect(workbench).toHaveAttribute('data-inventory-count','0');
});
