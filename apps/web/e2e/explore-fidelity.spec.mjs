import {expect, test} from '@playwright/test';
import {compileBlueprint} from '@winterholic/design-system-static-kit/service';
import {resetDocument, setAppearance} from '@winterholic/design-system-static-kit/edit';

const ref = {template: 'saas-landing', theme: 'aurora', themeVariant: 'clean-saas'};
const made = resetDocument(null, ref);
if (!made.ok) throw new Error(made.errors[0]?.message ?? 'Blueprint 생성 실패');
const expected = compileBlueprint(made.doc, {include: ['html']});
if (!expected.ok) throw new Error(expected.errors[0]?.message ?? 'Blueprint 컴파일 실패');

test('Explore HTML은 Core ./service 컴파일 바이트와 같다', async ({request}) => {
  const response = await request.get('/explore/saas-landing~theme_aurora~variant_clean-saas/render');
  expect(response.status()).toBe(200);
  expect(Buffer.compare(await response.body(), Buffer.from(expected.value.html, 'utf8'))).toBe(0);
});

test('상세 Blueprint 경로는 같은 ./edit 입력을 반환하고 모르는 ID는 404', async ({request}) => {
  const response = await request.get('/explore/saas-landing~theme_aurora~variant_clean-saas/blueprint.json');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual(made.doc);
  expect((await request.get('/explore/not-a-design/render')).status()).toBe(404);
  expect((await request.get('/explore/not-a-design/blueprint.json')).status()).toBe(404);
});

test('Studio 링크는 동일한 템플릿·테마·변형을 보존한다', async ({request}) => {
  const response = await request.get('/explore/saas-landing~theme_aurora~variant_clean-saas');
  const html = await response.text();
  expect(response.status()).toBe(200);
  expect(html).toContain('/studio?template=saas-landing&amp;theme=aurora&amp;variant=clean-saas');
});

test('복합 대표 디자인의 컴파일 HTML·Blueprint·화면·Studio 링크에 슬롯, 팔레트, 모드가 같다', async ({request,page:browser}) => {
  const ref = {template: 'saas-landing', palette: 'pearl', layout: {hero: 'product'}};
  const made = resetDocument(null, {...ref, discard: true});
  if (!made.ok) throw new Error(made.errors[0]?.message ?? 'Blueprint 생성 실패');
  const moded = setAppearance(made.doc, {mode: 'dark'});
  if (!moded.ok) throw new Error(moded.errors[0]?.message ?? '모드 적용 실패');
  const expected = compileBlueprint(moded.doc, {include: ['html']});
  if (!expected.ok) throw new Error(expected.errors[0]?.message ?? 'Blueprint 컴파일 실패');

  const id = 'saas-landing~palette_pearl~mode_dark~hero_product';
  const html = await request.get(`/explore/${id}/render`);
  const blueprint = await request.get(`/explore/${id}/blueprint.json`);
  const detail = await request.get(`/explore/${id}`);
  const list = await request.get('/explore');
  expect(html.status()).toBe(200);
  expect(Buffer.compare(await html.body(), Buffer.from(expected.value.html, 'utf8'))).toBe(0);
  expect(blueprint.status()).toBe(200);
  expect(await blueprint.json()).toEqual(moded.doc);
  expect(moded.doc.palette).toBe('pearl');
  expect(moded.doc.mode).toBe('dark');
  expect(moded.doc.tree.children.find(node => node.type === 'hero')?.variant).toBe('product');
  const page = await detail.text();
  expect(detail.status()).toBe(200);
  expect(page).toContain('hero:product');
  expect(page).toContain('/studio?template=saas-landing&amp;palette=pearl&amp;mode=dark&amp;layout=hero:product');
  const listHtml = await list.text();
  expect(list.status()).toBe(200);
  expect(listHtml).toContain(`/explore/${id}`);
  // 목록 카드는 사람이 읽는 말(팔레트 이름, 모드)만 보이고 내부 값(hero:product, 팔레트 id)은 상세의 "구성 값 자세히"에만 있다(web-audit E1).
  expect(listHtml).toContain('여러 재료를 함께 바꾼 사례');
  expect(listHtml).toContain('다크 모드');
  // Direct edit links now carry the exact internal layout value. It must not
  // leak into visible card text, but must remain in the actual handoff URL.
  await browser.goto('/explore');
  const card=browser.locator(`[data-design="${id}"]`).first();
  await expect(card).toBeVisible();
  await expect(card).not.toContainText('hero:product');
  await expect(card).not.toContainText('복합 대표 디자인');
  const edit=await card.getByTestId('design-studio-link').getAttribute('href');
  expect(new URL(edit,'http://localhost').searchParams.get('layout')).toBe('hero:product');
});


test('team chat revision has an explicit public path and exact Studio share while legacy stays unchanged',async({request,page})=>{
  const old=resetDocument(null,{template:'team-chat'});
  expect(old.ok).toBe(true);
  const legacy=await request.get('/explore/team-chat/blueprint.json');
  expect(await legacy.json()).toEqual(old.doc);
  expect(await (await request.get('/explore/team-chat/render')).text()).toBe(compileBlueprint(old.doc,{include:['html']}).value.html);
  await page.goto('/explore/team-chat');
  await page.getByRole('link',{name:'좁은 모바일 화면을 개선한 반응형 개정판 보기'}).click();
  await expect(page.getByRole('heading',{name:'팀 대화 · 반응형 개정판'})).toBeVisible();
  const bp=await (await request.get('/explore/team-chat/responsive/blueprint.json')).json();
  expect(bp.tree).toEqual(old.doc.tree);
  expect(bp.materials.renderRevision).toBe('responsive-1');
  expect(await (await request.get('/explore/team-chat/responsive/render')).text()).toBe(compileBlueprint(bp,{include:['html']}).value.html);
  const href=await page.getByRole('link',{name:'Studio에서 개정판 열기'}).getAttribute('href');
  const token=new URLSearchParams(new URL(href,'http://localhost').hash.slice(1)).get('d');
  expect(token).toMatch(/^[zj]\./);
  const {inflateRawSync}=await import('node:zlib');
  const bytes=Buffer.from(token.slice(2),'base64url');
  const payload=JSON.parse((token.startsWith('z.')?inflateRawSync(bytes):bytes).toString('utf8'));
  expect(payload.doc).toEqual(bp);
  expect(payload.origin).toBeNull();
  expect((await request.get('/explore/inbox/responsive/render')).status()).toBe(404);
});


test('current conversation exhibition points to the measured revision and exact static preview and editable export',async({page,request})=>{
  await page.goto('/explore?q=team-chat');
  const card=page.locator('[data-design="team-chat/responsive"]');
  await expect(card).toBeVisible();
  await expect(page.locator('[data-design="team-chat"]')).toHaveCount(0);
  await expect(card.locator('[data-preview="static"] img')).toHaveAttribute('src','/explore/team-chat/responsive/preview.svg');
  await expect(card.locator('iframe')).toHaveCount(0);
  const html=await (await request.get('/explore/team-chat/responsive/render')).text();
  const {toPreviewSvg}=await import('../lib/api/preview-svg.mjs');
  const svg=await request.get('/explore/team-chat/responsive/preview.svg');
  expect(svg.ok()).toBe(true);
  expect(await svg.text()).toBe(toPreviewSvg(html,{width:1280,height:800,title:'팀 대화 반응형 개정판 미리보기'}));
  const href=await card.getByTestId('design-studio-link').getAttribute('href');
  await card.locator('a[href="/explore/team-chat/responsive"]').click();
  await expect(page.getByRole('link',{name:'Studio에서 개정판 열기'})).toHaveAttribute('href',href);
  const bp=await (await request.get('/explore/team-chat/responsive/blueprint.json')).json();
  await page.getByRole('link',{name:'Studio에서 개정판 열기'}).click();
  await expect(page.locator('[data-phase="ready"]')).toBeVisible({timeout:30000});
  const pending=page.waitForEvent('download');
  await page.getByRole('button',{name:'JSON 내보내기'}).click();
  const downloaded=await pending;
  const {readFile}=await import('node:fs/promises');
  expect(JSON.parse(await readFile(await downloaded.path(),'utf8'))).toEqual(bp);
});


test('responsive chat detail explanation uses registered reading measure without narrowing the preview',async({page})=>{
  for(const width of [320,390,1024,1280,1440,1600]){
    await page.setViewportSize({width,height:900});
    await page.goto('/explore/team-chat/responsive');
    const desc=page.getByTestId('responsive-chat-description');
    await expect(desc).toBeVisible();
    const measured=await desc.evaluate(el=>{
      const style=getComputedStyle(el);
      const probe=document.createElement('span');
      probe.style.cssText='position:absolute;visibility:hidden;width:1ch;display:block';
      el.append(probe);
      const ch=probe.getBoundingClientRect().width;
      probe.remove();
      return {measure:el.getBoundingClientRect().width/ch,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    expect(measured.measure).toBeLessThanOrEqual(68.1);
    expect(measured.overflow).toBe(false);
  }
});
