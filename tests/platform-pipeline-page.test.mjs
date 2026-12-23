import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPlatform, assemblePage, PURPOSES, PURPOSE_IDS, columnsFor, TABLE_PAGE_ROWS, PAGE_STAGES} from '../src/platform/index.mjs';
import {PROFILES} from '../src/profiles/data.mjs';
import {normalizePageRequest, planPage} from '../src/platform/page-content.mjs';
import {createSlotFit} from '../src/platform/page.mjs';
const rawPlan = request => planPage(normalizePageRequest(request).intent, env).plan;

const env = createPlatform();
const kpis = n => Array.from({length: n}, (_, i) => ({label: `지표 ${i + 1}`, value: String(10 + i), trend: i % 2 ? 'down' : 'up', delta: `+${i}`, detail: '지난주 대비'}));
const rows = n => Array.from({length: n}, (_, i) => [`작업 ${i + 1}`, `담당 ${i % 5}`, ['진행', '완료', '대기'][i % 3]]);
const table = n => ({title: '작업', columns: ['작업', '담당', '상태'], rows: rows(n)});
const dash = (content, extra = {}) => assemblePage({purpose: 'work-dashboard', candidates: 1, content: {title: '운영 현황', ...content}, ...extra}, env);
const count = (html, re) => (html.match(new RegExp(re.source, 'g')) ?? []).length;
const codes = r => r.diagnostics.map(d => d.code);

test('the four required purposes assemble through the page pipeline, each from its template skeleton', () => {
  assert.deepEqual(PURPOSE_IDS, ['saas-landing', 'work-dashboard', 'editorial-docs', 'commerce']);
  const cases = {
    'saas-landing': {content: {hero: {title: '제품을 빠르게', body: '소개', action: {label: '시작'}}, features: [{title: 'A', body: 'a'}, {title: 'B', body: 'b'}, {title: 'C', body: 'c'}], cta: {title: '지금', action: {label: '무료'}}}, pattern: 'marketing-landing', marker: /class="kit-hero"/},
    'work-dashboard': {content: {kpis: kpis(4), table: table(5)}, pattern: 'dashboard-grid', marker: /data-purpose="card\.kpi"/},
    'editorial-docs': {content: {title: '글', lead: '리드', sections: [{title: '하나', body: '본문'}]}, pattern: 'editorial-article', marker: /class="kit-prose"/},
    commerce: {content: {title: '상품', products: Array.from({length: 6}, (_, i) => ({title: `상품 ${i}`, price: '1,000원', meta: '분류'}))}, pattern: 'commerce-listing', marker: /data-purpose="card\.product"/},
  };
  for (const purpose of PURPOSE_IDS) {
    const r = assemblePage({purpose, candidates: 1, content: cases[purpose].content}, env);
    assert.equal(r.ok, true, `${purpose}: ${JSON.stringify(r.diagnostics)}`);
    assert.equal(r.stage, PAGE_STAGES.at(-1));
    assert.equal(r.plan.pattern, cases[purpose].pattern, purpose);
    assert.match(r.value.html, cases[purpose].marker, `${purpose}: rendered by the legacy skeleton renderer`);
    assert.ok(PURPOSES[purpose].patterns.includes(r.plan.pattern));
    assert.match(r.value.css, /platform 0\.\d+\.\d+ page: /, 'platform tokens are in the output CSS');
  }
});

test('data amount changes the layout: KPI 3 vs 8 changes columns and density, with the reason recorded', () => {
  const three = dash({kpis: kpis(3), table: table(5)}), eight = dash({kpis: kpis(8), table: table(5)});
  assert.equal(three.ok && eight.ok, true, JSON.stringify([three.diagnostics, eight.diagnostics]));
  assert.match(three.value.html, /class="kit-grid" data-columns="three"/);
  assert.match(eight.value.html, /class="kit-grid" data-columns="four"/);
  assert.equal(count(three.value.html, /data-purpose="card\.kpi"/), 3);
  assert.equal(count(eight.value.html, /data-purpose="card\.kpi"/), 8);
  assert.equal(three.plan.axes.density, 'comfortable');
  assert.equal(eight.plan.axes.density, 'compact', '8 KPIs are placed densely');
  assert.equal(eight.plan.axisSources.density, 'content');
  const why = r => r.decisions.find(d => d.slot === 'layout.kpis.columns');
  assert.match(why(three).reason, /KPI 3개 → 3열 1줄/);
  assert.match(why(eight).reason, /KPI 8개 → 4열 2줄/);
  // an explicit density is never overridden by the content amount
  assert.equal(dash({kpis: kpis(8)}, {density: 'spacious'}).plan.axes.density, 'spacious');
  // no last row with a single cell
  for (let n = 3; n <= 12; n++) { const c = {three: 3, four: 4}[columnsFor(n)]; assert.notEqual(n % c, 1, `${n} KPIs on ${c} columns`); }
});

test('data amount changes the layout: table 5 rows vs 50 rows changes pattern, variant, toolbar and paging', () => {
  const small = dash({kpis: kpis(4), table: table(5)}), mid = dash({kpis: kpis(4), table: table(15)}), big = dash({kpis: kpis(4), table: table(50)});
  for (const r of [small, mid, big]) assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.equal(small.plan.pattern, 'dashboard-grid');
  assert.match(small.value.html, /data-purpose="table\.business"/);
  assert.equal(count(small.value.html, /kit-filterbar/), 0);
  assert.match(mid.value.html, /data-purpose="table\.business"/);
  assert.equal(count(mid.value.html, /class="kit-filterbar"/), 1, '11~20 rows get a search/filter bar');
  assert.equal(count(mid.value.html, /class="kit-pagination"/), 0);
  assert.equal(big.plan.pattern, 'erp-workspace', '50 rows need the pattern that has a pagination slot');
  assert.equal(big.plan.axes.density, 'compact');
  assert.equal(count(big.value.html, /class="kit-pagination"/), 1);
  const bodyRows = (big.value.html.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].match(/<tr/g) ?? []).length;
  assert.equal(bodyRows, TABLE_PAGE_ROWS, 'page 1 carries the first 20 rows; the rest is behind the pagination');
  assert.match(big.decisions.find(d => d.slot === 'layout.table.pages').reason, /50행은 한 쪽 20행씩 3쪽/);
  assert.match(big.value.html, /aria-current="page">1<span class="kit-sr"> 페이지<\/span><\/a><\/li><li><a href="#main">2/);
});

test('a 50-row table that also asks for a chart cannot fit any pattern: the refusal names the slot and the alternatives', () => {
  const r = dash({kpis: kpis(4), table: table(50), charts: [{preset: 'chart-preset:erp-quarterly-revenue'}]});
  assert.equal(r.ok, false);
  assert.equal(r.stage, 'planPage');
  assert.ok(codes(r).includes('P_PAGE_SLOT'));
  const msg = r.diagnostics.map(d => d.message).join('\n');
  assert.match(msg, /페이지네이션 칸이 없습니다/);
  assert.match(msg, /차트가 필요하면 dashboard-grid/);
  assert.ok(r.diagnostics.some(d => d.alternatives?.length));
});

test('intent.components are placed as real nodes: family wraps, props reach the output, and what cannot be placed is refused with a reason', () => {
  const card = (id, title, props) => ({base: 'base-component:card-surface', ...(props ? {props} : {}), content: {id, title, body: `${title} 본문`}});
  const r = dash({kpis: kpis(4)}, {components: [card('alpha', '알파 카드'), card('beta', '베타 카드', {behavior: 'link', media: 'start'}), card('gamma', '감마 카드')]});
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  const cards = [...r.value.html.matchAll(/<article class="kit-ctl-card"[^>]*>/g)].map(m => m[0]);
  assert.equal(cards.length, 3, 'every requested card is in the HTML, not only validated');
  for (const c of cards) assert.match(c, /data-family="[a-z-]+"/, 'each card is scoped to its family');
  assert.match(cards[1], /data-behavior="link"/);
  for (const t of ['알파 카드', '베타 카드', '감마 카드']) assert.ok(r.value.html.includes(t), t);
  assert.deepEqual(r.plan.components.filter(c => !c.auto).map(c => c.base), Array(3).fill('base-component:card-surface'));
  assert.equal(r.plan.slots.find(s => s.id === 'insights').nodes.includes('grid'), true, 'cards are laid out in a grid of the insights slot');
  const fam = r.candidates[0].selection.families['base-component:card-surface'];
  assert.ok(r.value.css.includes(`[data-family="${fam.slice('family:'.length)}"]`));

  const wrongSlot = dash({kpis: kpis(4)}, {components: [{...card('a', 'A'), slot: 'header'}, card('b', 'B')]});
  assert.equal(wrongSlot.ok, false);
  assert.equal(wrongSlot.diagnostics[0].code, 'P_PAGE_SLOT');
  assert.match(wrongSlot.diagnostics[0].message, /슬롯 header는 card-surface을 받지 않습니다/);
  assert.ok(wrongSlot.diagnostics[0].alternatives.includes('insights'));

  const missingSlot = dash({}, {components: [{...card('a', 'A'), slot: 'nowhere'}]});
  assert.equal(missingSlot.diagnostics[0].code, 'P_PAGE_SLOT');
  assert.deepEqual(missingSlot.diagnostics[0].alternatives, ['header', 'kpis', 'insights', 'detail']);

  const unknown = dash({}, {components: [{base: 'base-component:no-such', content: {}}]});
  assert.equal(unknown.diagnostics[0].code, 'P_PAGE_COMPONENT');
  assert.match(unknown.diagnostics[0].message, /페이지 노드로 놓을 수 없습니다/);

  const lone = dash({}, {components: [card('only', '혼자')]});
  assert.equal(lone.ok, false, 'a grid needs at least two cells');
  assert.match(lone.diagnostics[0].message, /격자는 2칸 이상/);
});

test('an open axis the family locks is refused per component, and a family prop reaches the node', () => {
  const locked = dash({kpis: kpis(4)}, {components: [{base: 'base-component:card-surface', props: {appearance: 'filled'}, content: {id: 'a', title: 'A', body: 'a'}}, {base: 'base-component:card-surface', content: {id: 'b', title: 'B', body: 'b'}}], families: ['family:quiet']});
  assert.equal(locked.ok, false);
  assert.ok(locked.blocked.length > 0 || locked.diagnostics.length > 0);
  assert.ok(locked.diagnostics.some(d => d.code === 'P_ATTR_LOCKED') || locked.blocked.some(b => b.blocked.some(x => x.code === 'P_ATTR_LOCKED')), JSON.stringify(locked.diagnostics));
});

test('charts are real nodes: all seven profile-listed presets assemble on the platform path (the profile path assembled two)', () => {
  const listed = [...new Set(Object.values(PROFILES).flatMap(p => p.charts.presets))];
  assert.equal(listed.length, 7);
  for (const preset of listed) {
    const r = dash({kpis: kpis(3), charts: [{preset}]});
    assert.equal(r.ok, true, `${preset}: ${JSON.stringify(r.diagnostics)}`);
    assert.match(r.value.html, /class="kit-chart"/, preset);
    assert.ok(r.decisions.some(d => d.slot === 'layout.chart' && d.id === preset), 'the placed preset is a recorded decision');
  }
  // user data replaces the preset sample and appears in the output
  const custom = dash({kpis: kpis(3), charts: [{preset: 'chart-preset:erp-quarterly-revenue', title: '내 매출', categories: ['가', '나', '다'], series: [{name: '제품', values: [1, 2, 3]}, {name: '서비스', values: [3, 2, 1]}]}]});
  assert.equal(custom.ok, true, JSON.stringify(custom.diagnostics));
  assert.ok(custom.value.html.includes('내 매출'));
  assert.ok(custom.value.html.includes('>가<') || custom.value.html.includes('가</'), 'custom categories are rendered');
  // 2 charts → grid, plus a list → aside
  const two = dash({charts: [{preset: 'chart-preset:erp-quarterly-revenue'}, {preset: 'chart-preset:sales-pipeline-value'}], list: {title: '다음 할 일', items: [{title: '결제 점검', description: '이번 주', status: '진행'}]}, kpis: kpis(3)});
  assert.equal(two.ok, true, JSON.stringify(two.diagnostics));
  assert.equal(count(two.value.html, /class="kit-chart"/), 2);
  assert.match(two.value.html, /kit-aside/);
  const bad = dash({charts: [{preset: 'chart-preset:does-not-exist'}]});
  assert.equal(bad.ok, false);
  assert.equal(bad.diagnostics[0].code, 'P_PAGE_CHART');
  const tooMany = dash({kpis: kpis(3), charts: Array(7).fill({preset: 'chart-preset:erp-quarterly-revenue'})});
  assert.equal(tooMany.diagnostics[0].code, 'P_PAGE_OVERFLOW');
});

test('content that does not fit is refused with the limit it hit, never truncated silently', () => {
  assert.equal(dash({kpis: kpis(1)}).diagnostics[0].code, 'P_PAGE_CONTENT');
  assert.match(dash({kpis: kpis(1)}).diagnostics[0].message, /2개 이상/);
  assert.equal(dash({kpis: kpis(13)}).diagnostics[0].code, 'P_PAGE_OVERFLOW');
  assert.equal(dash({table: {title: 'x', columns: ['a'], rows: []}}).diagnostics[0].code, 'P_PAGE_CONTENT');
  const landing = assemblePage({purpose: 'saas-landing', content: {features: [{title: '하나', body: '둘'}]}}, env);
  assert.equal(landing.diagnostics[0].code, 'P_PAGE_CONTENT');
  const faq = assemblePage({purpose: 'saas-landing', content: {faq: Array.from({length: 11}, (_, i) => ({question: `q${i}`, answer: 'a'}))}}, env);
  assert.equal(faq.diagnostics[0].code, 'P_PAGE_CONTENT');
});

test('landing features: card count sets the columns, and cards are placed as family members when a family exists', () => {
  const run = n => assemblePage({purpose: 'saas-landing', candidates: 1, content: {features: Array.from({length: n}, (_, i) => ({title: `기능 ${i + 1}`, body: `설명 ${i + 1}`}))}}, env);
  const [four, six, seven] = [run(4), run(6), run(7)];
  for (const r of [four, six, seven]) assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.match(four.value.html, /data-columns="four"/);
  assert.match(six.value.html, /data-columns="three"/);
  assert.match(seven.value.html, /data-columns="four"/);
  assert.equal(count(six.value.html, /data-purpose="card\.feature"/), 6, 'all six feature cards use the purpose family renderer');
  assert.ok(Object.keys(six.candidates[0].selection.families).includes('purpose:card.feature'));
  assert.ok(six.plan.components.every(c => c.auto === true));
});

test('editorial and docs: section count decides the pattern', () => {
  const sec = n => Array.from({length: n}, (_, i) => ({title: `절 ${i + 1}`, body: `본문 ${i + 1}`}));
  const art = assemblePage({purpose: 'editorial-docs', candidates: 1, content: {title: '글', lead: '리드', sections: sec(3)}}, env);
  const docs = assemblePage({purpose: 'editorial-docs', candidates: 1, content: {title: '문서', sections: sec(9)}}, env);
  assert.equal(art.plan.pattern, 'editorial-article');
  assert.equal(docs.plan.pattern, 'docs-reference');
  assert.equal(count(docs.value.html, /class="kit-prose"/), 9);
  const tooLong = assemblePage({purpose: 'editorial-docs', pattern: 'editorial-article', content: {title: '글', sections: sec(9)}}, env);
  assert.equal(tooLong.ok, false);
  assert.equal(tooLong.diagnostics[0].code, 'P_PAGE_OVERFLOW');
  assert.match(tooLong.diagnostics[0].message, /docs-reference/);
});

test('commerce listing: product count sets columns and pages; a 30-product list is page 1 of 3', () => {
  const products = n => Array.from({length: n}, (_, i) => ({title: `상품 ${i + 1}`, price: `${(i + 1) * 1000}원`, meta: '분류'}));
  const r = assemblePage({purpose: 'commerce', candidates: 1, content: {title: '상품', products: products(30)}}, env);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.equal(count(r.value.html, /data-purpose="card\.product"/), 12, 'one page of 12 purpose-family product cards');
  assert.equal(count(r.value.html, /class="kit-pagination"/), 1);
  assert.match(r.decisions.find(d => d.slot === 'layout.products.pages').reason, /30개는 한 쪽에 12개씩 3쪽/);
  const detail = assemblePage({purpose: 'commerce', pattern: 'commerce-detail', candidates: 1, content: {title: '상세'}}, env);
  assert.equal(detail.ok, true, JSON.stringify(detail.diagnostics));
  const mismatch = assemblePage({purpose: 'commerce', pattern: 'commerce-detail', content: {products: products(3)}}, env);
  assert.match(mismatch.diagnostics[0].message, /상품 목록 칸이 없습니다/);
});

test('request shape: closed keys, no HTML/CSS path, purpose and axis values are checked, axes from the request win', () => {
  const bad = assemblePage({purpose: 'work-dashboard', html: '<b>x</b>', css: 'a{}', content: {style: 'x'}}, env);
  assert.equal(bad.ok, false);
  assert.equal(bad.stage, 'normalizePage');
  assert.deepEqual(bad.diagnostics.map(d => d.path).sort(), ['$.content.style', '$.css', '$.html']);
  assert.ok(bad.diagnostics.every(d => d.code === 'P_REQUEST_KEY' && d.alternatives.length));
  const purpose = assemblePage({purpose: 'blog'}, env);
  assert.equal(purpose.diagnostics[0].code, 'P_PAGE_PURPOSE');
  assert.deepEqual(purpose.diagnostics[0].alternatives, PURPOSE_IDS);
  assert.equal(assemblePage({purpose: 'work-dashboard', shell: 'nope'}, env).diagnostics[0].code, 'P_ATTR_AXIS');
  assert.equal(assemblePage({purpose: 'work-dashboard', candidates: 99}, env).diagnostics[0].code, 'P_REQUEST_CANDIDATES');
  const shell = dash({kpis: kpis(4)}, {shell: 'topbar', width: 'standard', density: 'spacious'});
  assert.deepEqual([shell.plan.axes.shell, shell.plan.axes.width, shell.plan.axes.density], ['topbar', 'standard', 'spacious']);
  assert.match(shell.value.html, /data-shell="topbar"/);
  const notAllowed = assemblePage({purpose: 'work-dashboard', pattern: 'dashboard-grid', shell: 'minimal'}, env);
  assert.equal(notAllowed.diagnostics[0].code, 'P_ATTR_AXIS');
  assert.match(notAllowed.diagnostics[0].message, /dashboard-grid 패턴은 shell=minimal를 허용하지 않습니다/);
  const wrongPattern = assemblePage({purpose: 'work-dashboard', pattern: 'marketing-landing'}, env);
  assert.equal(wrongPattern.diagnostics[0].code, 'P_PAGE_PATTERN');
});

test('the output is deterministic and every CSS variable it reads has a value', () => {
  const req = {purpose: 'work-dashboard', content: {title: '운영 현황', kpis: kpis(5), table: table(12), charts: [{preset: 'chart-preset:sales-pipeline-value'}]}};
  assert.equal(JSON.stringify(assemblePage(req, env)), JSON.stringify(assemblePage(structuredClone(req), env)));
  const r = assemblePage(req, env);
  for (const c of r.candidates) {
    assert.match(c.value.standalone, /^<!doctype html>\n<html lang="ko" data-theme="light"/, 'a standalone document is produced from the same css and html');
    assert.ok(c.value.standalone.includes(c.value.css) && c.value.standalone.includes(c.value.html));
    assert.match(c.value.standalone, /Content-Security-Policy" content="default-src 'none'/);
    const defined = new Set([...c.value.css.matchAll(/(--[A-Za-z0-9-]+):/g)].map(m => m[1]));
    const used = [...new Set([...c.value.css.matchAll(/var\((--[A-Za-z0-9-]+)\)/g)].map(m => m[1]))];
    assert.deepEqual(used.filter(v => !defined.has(v)), [], c.id);
    assert.equal(c.quality.tokens.ok, true);
  }
});

test('ERP workspace retains table and supporting list together, with deterministic replay-ready slots', () => {
  const list = {title: '검토 대기', items: [{title: '재고 확인', description: '창고 A', status: '진행'}]};
  const r = dash({table: table(5), list}, {pattern: 'erp-workspace'});
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.match(r.value.html, /data-purpose="table\.business"/);
  assert.ok(r.value.html.includes('검토 대기'));
  assert.ok(r.value.html.includes('재고 확인'));
  assert.ok(r.decisions.some(d => d.slot === 'layout.work.list'));
  const crowded = dash({table: table(5), list, kpis: kpis(3)}, {pattern: 'erp-workspace'});
  assert.equal(crowded.ok, false);
  assert.ok(crowded.diagnostics.some(d => d.path === '$.content.list'));
});

test('ERP filters use the last declared column id for record-shaped rows', () => {
  const t = {title: '검토 현황', columns: [{id: 'task', label: '작업'}, {id: 'status', label: '상태'}],
    rows: Array.from({length: 11}, (_, i) => ({task: '업무 ' + i, status: i % 2 ? '검토중' : '완료됨'}))};
  const r = dash({table: t}, {pattern: 'erp-workspace'});
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  const toolbar = r.value.html.match(/<[^>]+class="kit-filterbar"[^>]*>[\s\S]*?<\/[^>]+>/);
  assert.ok(toolbar);
  const blueprint = r.value.blueprint;
  const filter = blueprint.tree.children.find(n => n.type === 'filter-bar');
  assert.deepEqual(filter.filters, ['전체', '검토중', '완료됨']);
});

test('oversized quote, pricing and article collections fail explicitly instead of truncating', () => {
  const cases = [
    ['saas-landing', 'marketing-landing', 'quotes', {quote: '후기', author: '작성자'}],
    ['saas-landing', 'marketing-landing', 'pricing', {plan: '요금제', price: '1000원', features: ['기능'], ctaLabel: '선택'}],
    ['editorial-docs', 'editorial-article', 'articles', {title: '글', excerpt: '본문'}],
    ['editorial-docs', 'docs-reference', 'articles', {title: '글', excerpt: '본문'}],
  ];
  for (const [purpose, pattern, field, item] of cases) {
    const r = assemblePage({purpose, pattern, candidates: 1, content: {[field]: Array.from({length: 13}, () => item)}}, env);
    assert.equal(r.ok, false, pattern + '/' + field);
    assert.ok(r.diagnostics.some(d => d.code === 'P_PAGE_OVERFLOW' && d.path === '$.content.' + field), JSON.stringify(r.diagnostics));
  }
});

test('malformed component entries produce request diagnostics, not a normalization exception', () => {
  for (const invalid of [null, 1, [], 'card']) {
    const r = assemblePage({purpose: 'work-dashboard', candidates: 1, components: [invalid]}, env);
    assert.equal(r.ok, false);
    assert.ok(r.diagnostics.some(d => d.code === 'P_REQUEST_COMPONENTS' && d.path === '$.components[0]'));
  }
});

test('malformed content collections return indexed diagnostics before page planning', () => {
  const cases = [
    ['work-dashboard', {actions: {}}, '$.content.actions'],
    ['work-dashboard', {actions: [null]}, '$.content.actions[0]'],
    ['work-dashboard', {list: null}, '$.content.list'],
    ['work-dashboard', {list: {items: 'invalid'}}, '$.content.list.items'],
    ['work-dashboard', {table: {columns: ['작업', null], rows: [['A', 'B']]}}, '$.content.table.columns[1]'],
    ['work-dashboard', {table: {columns: ['작업', '상태'], rows: [...rows(20), null]}}, '$.content.table.rows[20]'],
    ['saas-landing', {features: [{title: '정상', body: '본문'}, null]}, '$.content.features[1]'],
    ['commerce', {products: [{title: '정상', price: '100원'}, null]}, '$.content.products[1]'],
    ['commerce', {products: [...Array.from({length: 12}, () => ({title: '상품', price: '100원'})), null]}, '$.content.products[12]'],
    ['editorial-docs', {articles: [{title: '정상', excerpt: '본문'}, null]}, '$.content.articles[1]'],
  ];
  for (const [purpose, content, path] of cases) {
    const r = assemblePage({purpose, content, candidates: 1}, env);
    assert.equal(r.ok, false, path);
    assert.ok(r.diagnostics.some(d => d.code === 'P_PAGE_CONTENT' && d.path === path), JSON.stringify(r.diagnostics));
  }
});

test('record table label aliases resolve to canonical column ids without losing row identity', () => {
  const content = {table: {title: '검토', columns: ['작업', {id: 'status', label: '상태'}],
    rows: Array.from({length: 11}, (_, i) => ({id: 'r-' + i, '작업': '고유 작업 ' + i, '상태': '검토중', ...(i === 0 ? {status: '완료됨'} : {})}))}};
  const r = dash(content, {pattern: 'erp-workspace'});
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  const data = rawPlan({purpose: 'work-dashboard', pattern: 'erp-workspace', content, candidates: 1}).components.find(c => c.purpose === 'purpose:table.business').content;
  assert.deepEqual(data.rows[0], {id: 'r-0', 'column-0': '고유 작업 0', status: '완료됨'});
  assert.equal(data.rows[1].status, '검토중');
  assert.match(r.value.html, /고유 작업 0/);
  const filter = r.value.blueprint.tree.children.find(n => n.type === 'filter-bar');
  assert.deepEqual(filter.filters, ['전체', '검토중', '완료됨']);
});

test('analytic column inference considers later rows, not only the first rendered page', () => {
  const t = {title: '혼합 기록', kind: 'analytic', columns: ['항목', '측정'],
    rows: Array.from({length: 21}, (_, i) => ['항목 ' + i, i === 20 ? '미측정' : String(i + 1)])};
  const r = dash({table: t}, {pattern: 'erp-workspace'});
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  const data = rawPlan({purpose: 'work-dashboard', pattern: 'erp-workspace', content: {table: t}, candidates: 1}).components.find(c => c.purpose === 'purpose:table.analytic').content;
  assert.notEqual(data.columns[1].kind, 'number');
});

test('rebalanced landing feature chunks retain contiguous source identities', () => {
  const features = Array.from({length: 13}, (_, i) => ({title: '기능 ' + (i + 1), body: '설명 ' + (i + 1)}));
  const r = assemblePage({purpose: 'saas-landing', candidates: 1, content: {features}}, env);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  const cards = rawPlan({purpose: 'saas-landing', content: {features}, candidates: 1}).components.filter(c => c.purpose === 'purpose:card.feature');
  assert.deepEqual(cards.map(c => c.id), features.map((_, i) => 'feature-' + (i + 1)));
  assert.deepEqual(cards.map(c => c.content.title), features.map(c => c.title));
});

test('editorial content without a supported slot is reported instead of silently ignored', () => {
  const notice = {title: '중요 공지', body: '안내 내용'};
  const base = {purpose: 'editorial-docs', candidates: 1};
  const rejected = assemblePage({...base, pattern: 'docs-reference', content: {lead: '본문', notice}}, env);
  assert.equal(rejected.ok, false);
  assert.ok(rejected.diagnostics.some(d => d.code === 'P_PAGE_SLOT' && d.path === '$.content.notice'));
  const supported = assemblePage({...base, pattern: 'editorial-article', content: {lead: '본문', notice}}, env);
  assert.equal(supported.ok, true, JSON.stringify(supported.diagnostics));
  assert.match(supported.value.html, /중요 공지/);
  const list = assemblePage({...base, content: {lead: '본문', list: {items: [{title: '목록'}]}}}, env);
  assert.equal(list.ok, false);
  assert.ok(list.diagnostics.some(d => d.path === '$.content.list'));
});

test('automatic pattern selection honors requested axes before accepting a content-compatible plan', () => {
  const base = {purpose: 'editorial-docs', candidates: 1, content: {title: '가이드', lead: '설명'}};
  const wide = assemblePage({...base, width: 'wide'}, env);
  assert.equal(wide.ok, true, JSON.stringify(wide.diagnostics));
  assert.equal(wide.plan.pattern, 'docs-reference');
  assert.equal(wide.plan.axes.width, 'wide');
  assert.ok(wide.decisions.some(d => d.slot === 'layout.pattern' && d.reason.includes('editorial-article')));
  const pinned = assemblePage({...base, pattern: 'editorial-article', width: 'wide'}, env);
  assert.equal(pinned.ok, false);
  assert.ok(pinned.diagnostics.some(d => d.code === 'P_ATTR_AXIS' && d.path === '$.width'));
});

test('settings content selects its existing registered pattern instead of being dropped', () => {
  const notice = {title: '권한 안내', body: '관리자만 변경할 수 있습니다'};
  const sections = [{title: '접근 정책', body: '설정 설명'}];
  const r = dash({sections, notice});
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.equal(r.plan.pattern, 'admin-settings');
  assert.match(r.value.html, /접근 정책/);
  assert.match(r.value.html, /권한 안내/);
  const pinned = dash({notice}, {pattern: 'dashboard-grid'});
  assert.equal(pinned.ok, false);
  assert.ok(pinned.diagnostics.some(d => d.code === 'P_PAGE_SLOT' && d.path === '$.content.notice'));
  const mixed = dash({notice, kpis: kpis(3)});
  assert.equal(mixed.ok, false);
  assert.ok(mixed.diagnostics.some(d => d.path === '$.content.notice'));
});

test('settings-only sections use real list content and preserve long prose without a fake form', () => {
  const body = '관리 정책의 상세 설명 '.repeat(35);
  for (const sections of [
    [{title: '접근 정책', body: '사용자 권한을 확인합니다'}],
    [{title: '접근 정책', body}, {title: '보관 정책', body: '원본 데이터를 유지합니다'}],
  ]) {
    const r = dash({sections}, {pattern: 'admin-settings'});
    assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
    assert.match(r.value.html, /class="kit-list/);
    assert.match(r.value.html, /접근 정책/);
    assert.doesNotMatch(r.value.html, /<form\b/);
    for (const s of sections) assert.ok(r.value.html.includes(s.body.trim()), s.title + ' body retained');
  }
});
test('automatic incompatible shell diagnostics preserve the canonical message without a repeated pattern prefix', () => {
  const request = {purpose: 'commerce', shell: 'dock', content: {title: '상품'}, candidates: 1};
  const r = assemblePage(request, env);
  assert.equal(r.ok, false);
  const d = r.diagnostics.find(x => x.code === 'P_ATTR_AXIS' && x.path === '$.shell');
  assert.ok(d);
  assert.equal(d.message, 'commerce-listing 패턴은 shell=dock를 허용하지 않습니다(허용: stacked·topbar·centered)');
});

test('family slot fit memoizes per-component checks without dropping refusal reasons or leaking content', () => {
  const base = 'base-component:card';
  const family = {id: 'family:quiet', members: {[base]: true}};
  const slot = {key:'purpose:card.kpi', bases:[base], purpose:{id:'purpose:card.kpi'}};
  const components = ['first','second','third'].map(label => ({content:{label},variant:{},props:{}}));
  let calls = 0;
  const check = (_, request) => {
    calls++;
    const label = request.content.label;
    return label === 'second' ? {ok:true,errors:[]} : {ok:false,errors:[{code:'TEST',message:label}]};
  };
  const memo = createSlotFit(slot, components, check);
  // The first failure short-circuits the fit check, then the diagnostic
  // walk evaluates all remaining components exactly once.
  assert.equal(memo.fits(family), false);
  assert.equal(calls,1);
  assert.deepEqual(memo.why(family).map(e=>e.message),['first','third']);
  assert.equal(calls,3);
  for(let i=0;i<36;i++){assert.equal(memo.fits(family),false);assert.deepEqual(memo.why(family).map(e=>e.message),['first','third']);}
  assert.equal(calls,3);
  const other = createSlotFit(slot, [{content:{label:'second'},variant:{},props:{}}], check);
  assert.equal(other.fits(family), true);
  assert.equal(calls,4);
  assert.equal(memo.fits({id:'family:editorial',members:{}}),false);
  assert.equal(calls,4);
});
