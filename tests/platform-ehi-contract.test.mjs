import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleDesign, compileBlueprint} from '../src/service/index.mjs';
import {PURPOSE_FAMILIES, getPurposeFamily, renderPurposeFamily} from '../src/platform/families/index.mjs';
import {platformEnv} from '../src/platform/compile.mjs';
import {EHI_RUNTIME} from '../src/platform/families/action.mjs';

const EXPECTED = [
  'purpose:navigation.collapsible-sidebar',
  'purpose:navigation.drawer',
  'purpose:navigation.command-menu',
  'purpose:navigation.context-menu',
  'purpose:overlay.drawer',
  'purpose:overlay.popover',
  'purpose:overlay.dropdown-menu',
  'purpose:overlay.contextual-help',
  'purpose:feedback.callout',
  'purpose:feedback.circular-progress',
  'purpose:feedback.loading-overlay',
  'purpose:feedback.status-indicator',
];
const BASE = assembleDesign({purpose: 'work-dashboard', candidates: 1, content: {title: '운영', kpis: [{label: 'A', value: '1'}, {label: 'B', value: '2'}, {label: 'C', value: '3'}]}}, {include: ['blueprint']}).value.candidates[0].value.blueprint;

test('E/H/I interaction runtime is valid executable JavaScript', () => {
  assert.doesNotThrow(() => new Function(EHI_RUNTIME));
});

test('E/H/I formerly missing requirements are registered as independent purpose materials', () => {
  const registered = new Set(PURPOSE_FAMILIES.map(x => x.id));
  for (const id of EXPECTED) assert.ok(registered.has(id), `${id} is registered`);
});

test('E/H/I purpose examples render escaped content and declare live keyboard/focus behavior', () => {
  const env = platformEnv();
  for (const id of EXPECTED) {
    const family = getPurposeFamily(id);
    assert.ok(family, id);
    assert.ok(family.a11y?.keyboard && family.interactions?.length, `${id} declares interaction contract`);
    const result = renderPurposeFamily(env, id, {visual: 'family:quiet', ...family.example, id: `test-${id.split('.').at(-1)}`});
    assert.equal(result.ok, true, `${id}: ${JSON.stringify(result.errors)}`);
    assert.ok(result.html.includes('data-purpose='), id);
    assert.ok(!result.html.includes('<script'), `${id} cannot turn user text into markup`);
    assert.deepEqual([...result.bases].sort(), [...family.bases].sort(), `${id} renders every base declared by its material contract`);
    const controls = [...result.html.matchAll(/aria-controls="([^"]+)"/g)].map(x => x[1]);
    for (const target of controls) assert.ok(result.html.includes(`id="${target}"`), `${id}: aria-controls ${target} resolves`);
  }
  for (const id of ['purpose:navigation.command-menu', 'purpose:navigation.context-menu', 'purpose:overlay.dropdown-menu']) {
    const result = renderPurposeFamily(env, id, {visual: 'family:quiet', ...getPurposeFamily(id).example, id: `menu-${id.split('.').at(-1)}`});
    assert.match(result.html, /role="menu"[\s\S]*role="menuitem"/, `${id} exposes valid menu/menuitem roles`);
  }
});

test('E/H/I renderer escapes hostile values and progress values are visible in the drawn track', () => {
  const env = platformEnv();
  const family = getPurposeFamily('purpose:overlay.popover');
  const result = renderPurposeFamily(env, family.id, {visual: 'family:quiet', ...family.example, id: 'safe-popover', content: {label: '<img src=x onerror=alert(1)>', description: 'hello $& <script>'}});
  assert.equal(result.ok, true);
  assert.ok(result.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!result.html.includes('<img') && !result.html.includes('<script>'));
  const progress = getPurposeFamily('purpose:feedback.circular-progress');
  const rendered = renderPurposeFamily(env, progress.id, {visual: 'family:quiet', ...progress.example, id: 'progress', content: {label: '업로드', value: 73}});
  assert.equal(rendered.ok, true);
  assert.match(rendered.html, /background:conic-gradient\(var\(--kit-action\) 73%,var\(--kit-soft\) 0\)/);
  const status = getPurposeFamily('purpose:feedback.status-indicator');
  const unknownTone = renderPurposeFamily(env, status.id, {visual: 'family:quiet', ...status.example, id: 'status', content: {label: '상태', tone: '<script>'}});
  assert.equal(unknownTone.ok, true);
  assert.ok(unknownTone.html.includes('data-tone="neutral"'));
  assert.ok(!unknownTone.html.includes('&lt;script&gt;') && !/data-tone="(?!neutral)[^"]*<?script/.test(unknownTone.html), 'the unknown tone value is never echoed into the markup');
  assert.deepEqual(unknownTone.bases, ['base-component:feedback-message'], 'the safe fallback still resolves the feedback base axes (tone info)');
  assert.match(unknownTone.html, /<span class="ehi ehi-status" role="status" aria-live="polite" data-tone="neutral"><span class="ehi-dot" aria-hidden="true"><\/span><span class="kit-ctl-sr">상태: <\/span><span>상태<\/span><\/span>/, 'status indicator is one live region with a decorative dot, a hidden tone word and the label');
});

test('E/H/I purpose Blueprint compiles the real renderer, records material IDs, and emits runtime only when needed', () => {
  const env = platformEnv();
  for (const id of EXPECTED) {
    const family = getPurposeFamily(id), bp = structuredClone(BASE);
    bp.materials.purposes = [0, 1].map(i => ({id, visual: 'family:quiet', uid: `ehi-${id.split('.').at(-1)}-${i}`, variant: family.example.variant, props: family.example.props, content: family.example.content}));
    const grid = bp.tree.children.find(n => n.type === 'grid');
    grid.columns = 'two';
    grid.children = [0, 1].map(i => ({type: 'metric', label: `platform-purpose-${i}`, value: '0'}));
    const first = compileBlueprint(bp, {include: ['html', 'css', 'manifest']}), again = compileBlueprint(structuredClone(bp), {include: ['html', 'css', 'manifest']});
    assert.equal(first.ok, true, `${id}: ${JSON.stringify(first.errors)}`);
    assert.deepEqual(again, first, `${id} is deterministic`);
    const markup = renderPurposeFamily(env, id, {visual: 'family:quiet', ...family.example, id: `ehi-${id.split('.').at(-1)}-0`});
    assert.ok(first.value.html.includes(markup.html), `${id} compiles the direct Core renderer`);
    assert.ok(first.value.css.includes('.ehi'), `${id} consumes its CSS`);
    assert.ok(first.value.css.includes('@media(prefers-reduced-motion:reduce)'));
    assert.ok(first.value.css.includes('.ehi-status[data-tone=success] .ehi-dot'), `${id} receives feedback tone styling from tokens`);
    assert.deepEqual(first.value.manifest.platform.materials.purposes.map(x => x.id), [id, id]);
    const generatedIds = [...first.value.html.matchAll(/aria-controls="([^"]+)"/g)].map(x => x[1]);
    assert.equal(new Set(generatedIds).size, generatedIds.length, `${id}: generated ids are unique`);
    for (const target of generatedIds) assert.ok(first.value.html.includes(`id="${target}"`), `${id}: generated control target ${target} exists`);
    const allIds = [...first.value.html.matchAll(/\sid="([^"]+)"/g)].map(x => x[1]);
    assert.equal(new Set(allIds).size, allIds.length, `${id}: all emitted ids stay unique across repeated instances`);
    const needsRuntime = ['purpose:overlay.popover', 'purpose:overlay.drawer', 'purpose:overlay.dropdown-menu', 'purpose:overlay.contextual-help', 'purpose:navigation.drawer', 'purpose:navigation.command-menu', 'purpose:navigation.context-menu', 'purpose:navigation.collapsible-sidebar'].includes(id);
    assert.equal(first.value.html.includes('window.__kitEhi'), needsRuntime, `${id} runtime is emitted exactly when needed`);
  }
});

test('E/H/I every record entry names a function the module really exports', async () => {
  for (const id of EXPECTED) {
    const family = getPurposeFamily(id), mod = await import(`../${family.entry.module}`);
    assert.equal(typeof mod[family.entry.export], 'function', `${id}: ${family.entry.module}#${family.entry.export} is exported`);
  }
});


// Explicit embedded interactions are additional content, never shell replacements.
const EMBEDDED_INTERACTIONS = [
  'purpose:navigation.tabs', 'purpose:navigation.command-menu', 'purpose:navigation.context-menu',
  'purpose:overlay.contextual-help', 'purpose:overlay.dropdown-menu',
  'purpose:overlay.popover', 'purpose:overlay.drawer',
];
test('explicit body interaction slots preserve content and replay through the actual page compiler', () => {
  for (const id of EMBEDDED_INTERACTIONS) {
    const family = getPurposeFamily(id);
    const tabs = id === 'purpose:navigation.tabs';
    const request = {
      purpose: tabs ? 'work-dashboard' : 'saas-landing',
      pattern: tabs ? 'admin-settings' : 'marketing-landing',
      candidates: 1,
      content: tabs ? {title: '기존 설정', list: {title: '기존 설정 목록', items: [{title: '알림 설정', description: '알림을 관리합니다'}]}, sections: [{title: '기존 본문', body: '기존 설정 설명'}]}
        : {title: '기존 제품', features: [{title: '기능 하나', body: '기존 설명 하나'}, {title: '기능 둘', body: '기존 설명 둘'}]},
      components: [{purpose: id, family: 'family:soft', slot: tabs ? 'panels' : 'sections', ...family.example, id: 'embedded-interaction'}],
    };
    const result = assembleDesign(request, {include: ['standalone', 'css', 'blueprint']});
    assert.equal(result.ok, true, id + ': ' + JSON.stringify(result.errors));
    const value = result.value.candidates[0].value;
    assert.ok(value.standalone.includes('data-purpose="' + id.slice(8) + '"'), id);
    assert.ok(value.standalone.includes(tabs ? '기존 설정 설명' : '기존 설명 하나'), id + ': preserves original content');
    assert.equal(value.blueprint.materials.purposes.filter(p=>p.id===id).length, 1);
    const replay = compileBlueprint(structuredClone(value.blueprint), {include:['html','css']});
    assert.equal(replay.ok, true, JSON.stringify(replay.errors));
    assert.equal(replay.value.html, value.standalone);
    assert.equal(replay.value.css, value.css);
    for (const slot of ['header', undefined]) {
      const invalid = assembleDesign({...request, components:[{...request.components[0],slot}]});
      assert.equal(invalid.ok,false,id+' must not implicitly occupy chrome or unspecified slots');
      assert.ok(invalid.errors.some(e=>e.code==='P_PAGE_SLOT'), JSON.stringify(invalid.errors));
    }
  }
});
test('global navigation and FAB are not admitted to generic body sections',()=>{
  for(const id of ['purpose:navigation.topbar','purpose:navigation.bottom','purpose:navigation.sidebar','purpose:navigation.collapsible-sidebar','purpose:navigation.drawer','purpose:button.fab']){
    const family=getPurposeFamily(id);
    const work=!family.contexts.includes('any')&&!family.contexts.includes('landing');
    const bottom=id==='purpose:navigation.bottom';
    const result=assembleDesign({purpose:bottom?'commerce':work?'work-dashboard':'saas-landing',pattern:bottom?'commerce-detail':work?'admin-settings':'marketing-landing',candidates:1,components:[{purpose:id,family:'family:soft',slot:bottom?'info':work?'panels':'sections',...family.example}]});
    assert.equal(result.ok,false,id);
    assert.ok(result.errors.some(e=>e.code==='P_PAGE_SLOT'),id+': '+JSON.stringify(result.errors));
  }
});


test('embedded settings tabs preserve the required template forms when no page content is supplied',()=>{
  const family=getPurposeFamily('purpose:navigation.tabs');
  const result=assembleDesign({purpose:'work-dashboard',pattern:'admin-settings',candidates:1,components:[{purpose:family.id,family:'family:soft',slot:'panels',id:'embedded-tabs',...family.example}]},{include:['standalone','css','blueprint']});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const value=result.value.candidates[0].value;
  assert.match(value.standalone,/프로필 설정/);
  assert.match(value.standalone,/알림 설정/);
  assert.equal(value.blueprint.materials.purposes.filter(p=>p.id===family.id).length,1);
  assert.match(value.standalone,/data-purpose="navigation\.tabs"/);
  const replay=compileBlueprint(structuredClone(value.blueprint),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,value.standalone);
  assert.equal(replay.value.css,value.css);
});


test('explicit topbar shell replaces only the header and replays without a body marker',()=>{
  const family=getPurposeFamily('purpose:navigation.topbar');
  const content={...family.example.content,brandHref:'#main',items:[{label:'소개',href:'#main',current:true},{label:'기능',href:'#features'},{label:'요금',href:'#pricing'}]};
  const component={purpose:family.id,family:'family:soft',slot:'shell-header',id:'topbar-shell',...family.example,content};
  const request={purpose:'saas-landing',pattern:'marketing-landing',candidates:1,components:[component]};
  const result=assembleDesign(request,{include:['standalone','css','blueprint']});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const value=result.value.candidates[0].value, bp=value.blueprint;
  assert.equal(bp.shell,'topbar');
  assert.equal(bp.materials.purposes[0].placement,'shell-header');
  assert.equal(bp.chrome.action,undefined);
  assert.doesNotMatch(JSON.stringify(bp.tree),/platform-purpose-0/);
  // Count actual rendered elements, not the matching selectors in inline CSS.
  assert.equal((value.standalone.match(/<div\b[^<>]*\bdata-purpose="navigation\.topbar"[^<>]*>/g)??[]).length,1);
  assert.doesNotMatch(value.standalone,/<header class="kit-header">/);
  assert.match(value.standalone,/<main class="kit-main" id="main"/);
  assert.match(value.standalone,/<footer class="kit-footer"/);
  assert.match(value.standalone,/href="#s-features"/);
  assert.match(value.standalone,/href="#s-pricing"/);
  assert.match(value.standalone,/id="s-features"/);
  assert.match(value.standalone,/id="s-pricing"/);
  assert.equal(bp.materials.purposes[0].content.items[1].href,'#features');
  const replay=compileBlueprint(structuredClone(bp),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,value.standalone);
  assert.equal(replay.value.css,value.css);
  for(const patch of [
    {shell:'centered'},
    {components:[component,{...component,id:'topbar-second'}]},
    {components:[{...component,purpose:'purpose:button.fab'}]},
    {content:{nav:[{label:'소개',href:'#main'}]}},
    {components:[{...component,content:{...content,items:[{label:'소개',href:'#main'},{label:'없는 구역',href:'#missing-anchor'}]}}]},
    {components:[{...component,content:{...content,brandHref:'javascript:alert(1)'}}]},
    {components:[{...component,content:{...content,items:[{label:'소개',href:'#main'},{label:'추가',href:'#main',children:[{label:'잘못된 링크',href:'javascript:alert(1)'}]}]}}]},
  ]){
    const rejected=assembleDesign({...request,...patch});
    assert.equal(rejected.ok,false,JSON.stringify(patch));
  }
  const duplicate=structuredClone(bp);
  duplicate.materials.purposes.push({...duplicate.materials.purposes[0],uid:'other-topbar'});
  assert.equal(compileBlueprint(duplicate).ok,false);
  const marker=structuredClone(bp);
  marker.tree.children.push({type:'metric',label:'platform-purpose-0',value:'0'});
  assert.equal(compileBlueprint(marker).ok,false);
});


test('explicit navigation drawer owns the primary menu and replays without a body marker',()=>{
  const family=getPurposeFamily('purpose:navigation.drawer');
  const content={...family.example.content,items:[{label:'소개',href:'#main',current:true},{label:'기능',href:'#features'},{label:'요금',href:'#pricing'}]};
  const component={purpose:family.id,family:'family:soft',slot:'shell-drawer',id:'drawer-shell',...family.example,content};
  const request={purpose:'saas-landing',pattern:'marketing-landing',candidates:1,components:[component]};
  const result=assembleDesign(request,{include:['standalone','css','blueprint']});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const value=result.value.candidates[0].value,bp=value.blueprint;
  assert.equal(bp.shell,'topbar');
  assert.equal(bp.materials.purposes[0].placement,'shell-drawer');
  assert.equal(bp.chrome.action,undefined);
  assert.doesNotMatch(JSON.stringify(bp.tree),/platform-purpose-0/);
  assert.match(value.standalone,/<header class="kit-header" data-shell-drawer>/);
  assert.doesNotMatch(value.standalone,/<nav class="kit-nav"/);
  assert.match(value.standalone,/data-purpose="navigation\.drawer"/);
  assert.match(value.standalone,/href="#s-features"/);
  assert.match(value.standalone,/id="s-features"/);
  assert.match(value.standalone,/<main class="kit-main" id="main"/);
  assert.match(value.standalone,/<footer class="kit-footer"/);
  const replay=compileBlueprint(structuredClone(bp),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,value.standalone);
  assert.equal(replay.value.css,value.css);
  const topbar=getPurposeFamily('purpose:navigation.topbar');
  for(const patch of [
    {shell:'centered'},
    {components:[component,{...component,id:'drawer-second'}]},
    {components:[component,{purpose:topbar.id,slot:'shell-header',family:'family:soft',...topbar.example,id:'mixed-nav'}]},
    {content:{nav:[{label:'소개',href:'#main'}]}},
    {components:[{...component,content:{...content,items:[{label:'소개',href:'#main'},{label:'없는 구역',href:'#missing-anchor'}]}}]},
    {components:[{...component,content:{...content,items:[{label:'소개',href:'#main'},{label:'위험',href:'javascript:alert(1)'}]}}]},
  ])assert.equal(assembleDesign({...request,...patch}).ok,false,JSON.stringify(patch));
  const marker=structuredClone(bp);
  marker.tree.children.push({type:'metric',label:'platform-purpose-0',value:'0'});
  assert.equal(compileBlueprint(marker).ok,false);
});


test('explicit sidebar shell preserves dashboard content and exact replay',()=>{
  const family=getPurposeFamily('purpose:navigation.sidebar');
  const content={...family.example.content,brandHref:'#main',items:[{label:'대시보드',href:'#main',icon:'home',current:true},{label:'도움말',href:'https://github.com/winterholic/design-system-static-kit',icon:'help-circle'}],footerItems:[{label:'설명서',href:'https://github.com/winterholic/design-system-static-kit#readme',icon:'file'},{label:'본문',href:'#main',icon:'grid'}]};
  const component={purpose:family.id,family:'family:soft',slot:'shell-aside',id:'sidebar-shell',...family.example,content};
  const request={purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,components:[component]};
  const result=assembleDesign(request,{include:['standalone','css','blueprint']});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const value=result.value.candidates[0].value,bp=value.blueprint;
  assert.equal(bp.shell,'sidebar');
  assert.equal(bp.materials.purposes[0].placement,'shell-aside');
  assert.equal(bp.chrome.action,undefined);
  assert.doesNotMatch(JSON.stringify(bp.tree),/platform-purpose-0/);
  assert.equal((value.standalone.match(/<div\b[^<>]*\bdata-purpose="navigation\.sidebar"[^<>]*>/g)??[]).length,1);
  assert.doesNotMatch(value.standalone,/<header class="kit-header">/);
  assert.match(value.standalone,/<main class="kit-main" id="main"/);
  // Default dashboard always includes its required KPI grid; detail table is optional.
  assert.match(value.standalone,/진행 중 프로젝트/);
  const replay=compileBlueprint(structuredClone(bp),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,value.standalone);
  assert.equal(replay.value.css,value.css);
  for(const patch of [{shell:'topbar'},{components:[component,{...component,id:'other-sidebar'}]},{content:{nav:[{label:'본문',href:'#main'}]}},{components:[{...component,content:{...content,brandHref:'#missing'}}]},{components:[{...component,content:{...content,footerItems:[{label:'잘못된 링크',href:'#missing'},{label:'본문',href:'#main'}]}}]}])assert.equal(assembleDesign({...request,...patch}).ok,false,JSON.stringify(patch));
  const duplicate=structuredClone(bp); duplicate.materials.purposes.push({...duplicate.materials.purposes[0],uid:'other-sidebar'}); assert.equal(compileBlueprint(duplicate).ok,false);
  const marker=structuredClone(bp); marker.tree.children.push({type:'metric',label:'platform-purpose-0',value:'0'}); assert.equal(compileBlueprint(marker).ok,false);
});


test('collapsible sidebar uses the explicit aside without inventing brand or body markers',()=>{
  const family=getPurposeFamily('purpose:navigation.collapsible-sidebar');
  const content={...family.example.content,items:[{label:'설정',href:'#main',current:true},{label:'도움말',href:'https://github.com/winterholic/design-system-static-kit'}]};
  const component={purpose:family.id,family:'family:soft',slot:'shell-aside',id:'collapsible-sidebar-shell',...family.example,content};
  const request={purpose:'work-dashboard',pattern:'admin-settings',candidates:1,components:[component]};
  const result=assembleDesign(request,{include:['standalone','css','blueprint']});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const value=result.value.candidates[0].value,bp=value.blueprint;
  assert.equal(bp.shell,'sidebar');
  assert.equal(bp.materials.purposes[0].placement,'shell-aside');
  assert.deepEqual(bp.materials.purposes[0].content,content);
  assert.equal(bp.chrome.action,undefined);
  assert.doesNotMatch(JSON.stringify(bp.tree),/platform-purpose-0/);
  assert.equal((value.standalone.match(/<div\b[^<>]*\bdata-purpose="navigation\.collapsible-sidebar"[^<>]*>/g)??[]).length,1);
  assert.doesNotMatch(value.standalone,/<header class="kit-header">/);
  assert.match(value.standalone,/프로필 설정/);
  assert.match(value.standalone,/알림 설정/);
  const replay=compileBlueprint(structuredClone(bp),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,value.standalone);
  assert.equal(replay.value.css,value.css);
  const sidebar=getPurposeFamily('purpose:navigation.sidebar');
  for(const patch of [{shell:'topbar'},{components:[component,{...component,id:'other-collapsible'}]},{components:[component,{purpose:sidebar.id,slot:'shell-aside',family:'family:soft',id:'second-menu',...sidebar.example}]},{content:{nav:[{label:'본문',href:'#main'}]}},{components:[{...component,content:{...content,items:[{label:'설정',href:'#missing'},{label:'도움말',href:'#main'}]}}]},{components:[{...component,content:{...content,items:[{label:'설정',href:'javascript:alert(1)'},{label:'도움말',href:'#main'}]}}]}])assert.equal(assembleDesign({...request,...patch}).ok,false,JSON.stringify(patch));
  const marker=structuredClone(bp); marker.tree.children.push({type:'metric',label:'platform-purpose-0',value:'0'}); assert.equal(compileBlueprint(marker).ok,false);
});


test('bottom navigation has one explicit dock slot and exact replay',()=>{
  const family=getPurposeFamily('purpose:navigation.bottom');
  const content={label:'하단 메뉴',items:[{label:'일정',href:'#main',icon:'calendar',current:true},{label:'프로젝트',href:'https://github.com/winterholic/design-system-static-kit',icon:'folder'},{label:'도움말',href:'https://github.com/winterholic/design-system-static-kit#readme',icon:'help-circle'}]};
  const component={purpose:family.id,family:'family:soft',slot:'shell-bottom',id:'bottom-shell',...family.example,variant:{position:'sticky'},content};
  const request={purpose:'work-dashboard',domainContext:'mobile-app',pattern:'mobile-navigation',candidates:1,components:[component]};
  const result=assembleDesign(request,{include:['standalone','css','blueprint']});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const value=result.value.candidates[0].value,bp=value.blueprint;
  assert.equal(bp.shell,'dock');
  assert.equal(bp.materials.purposes[0].placement,'shell-bottom');
  assert.deepEqual(bp.materials.purposes[0].content,content);
  assert.equal(bp.chrome.action,undefined);
  assert.doesNotMatch(JSON.stringify(bp.tree),/platform-purpose-0/);
  assert.equal((value.standalone.match(/<div\b[^<>]*\bdata-purpose="navigation\.bottom"[^<>]*>/g)??[]).length,1);
  assert.doesNotMatch(value.standalone,/<nav class="kit-nav"/);
  assert.match(value.standalone,/data-shell-bottom-brand/);
  assert.match(value.standalone,/가을 마켓 데이 일정/);
  assert.match(value.standalone,/참여 공방/);
  const replay=compileBlueprint(structuredClone(bp),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,value.standalone);
  assert.equal(replay.value.css,value.css);
  for(const patch of [{shell:'topbar'},{components:[component,{...component,id:'other-bottom'}]},{content:{nav:[{label:'본문',href:'#main',icon:'home'}]}},{components:[{...component,content:{...content,items:content.items.slice(0,2)}}]},{components:[{...component,content:{...content,items:content.items.map((x,i)=>i===1?{...x,href:'#missing'}:x)}}]},{components:[{...component,content:{...content,items:content.items.map((x,i)=>i===1?{label:x.label,href:x.href}:x)}}]}])assert.equal(assembleDesign({...request,...patch}).ok,false,JSON.stringify(patch));
  const marker=structuredClone(bp); marker.tree.children.push({type:'metric',label:'platform-purpose-0',value:'0'}); assert.equal(compileBlueprint(marker).ok,false);
});


test('FAB shell action preserves legacy navigation, has no body marker and replays exactly',()=>{
  const family=getPurposeFamily('purpose:button.fab');
  const component={purpose:family.id,family:'family:soft',slot:'shell-action',id:'fab-shell',...family.example};
  const request={purpose:'work-dashboard',pattern:'dashboard-grid',shell:'topbar',candidates:1,components:[component]};
  const result=assembleDesign(request,{include:['standalone','css','blueprint']});
  assert.equal(result.ok,true,JSON.stringify(result.errors));
  const value=result.value.candidates[0].value,bp=value.blueprint;
  assert.equal(bp.shell,'topbar');
  assert.equal(bp.materials.purposes[0].placement,'shell-action');
  assert.deepEqual(bp.materials.purposes[0].content,family.example.content);
  assert.equal(bp.chrome.action,undefined);
  assert.doesNotMatch(JSON.stringify(bp.tree),/platform-purpose-0/);
  assert.equal((value.standalone.match(/<div\b[^<>]*\bdata-purpose="button\.fab"[^<>]*>/g)??[]).length,1);
  assert.match(value.standalone,/<nav class="kit-nav"/);
  assert.match(value.standalone,/kit-fab-press/);
  const replay=compileBlueprint(structuredClone(bp),{include:['html','css']});
  assert.equal(replay.ok,true,JSON.stringify(replay.errors));
  assert.equal(replay.value.html,value.standalone);
  assert.equal(replay.value.css,value.css);
  for(const patch of [{shell:'sidebar'},{components:[component,{...component,id:'fab-second'}]},{components:[{...component,purpose:'purpose:button.primary'}]},{purpose:'work-dashboard',domainContext:'mobile-app',pattern:'mobile-navigation',shell:'dock'}])assert.equal(assembleDesign({...request,...patch}).ok,false,JSON.stringify(patch));
  const bad=structuredClone(bp);bad.chrome.action={label:'두 번째 동작',href:'#main'};assert.equal(compileBlueprint(bad).ok,false);
});
