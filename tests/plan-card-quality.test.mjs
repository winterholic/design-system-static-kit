import test from 'node:test';
import assert from 'node:assert/strict';
import {createBlueprint, nodeSpecs} from '../src/catalog.mjs';
import {compile, validateBlueprint} from '../src/compiler.mjs';
import {catalogRegistry} from '../src/materials/index.mjs';

// Legacy pricing owns its nested plan cards. Keep the existing renderer,
// input contract and evidence honest instead of inventing a standalone plan.
const plan = (name, price, features, action, fields = {}) =>
  ({type: 'plan', name, price, features, action, ...fields});
const action = (label, variant = 'secondary') => ({label, variant, href: '#main'});
const fixture = () => {
  const doc = createBlueprint('pricing-page');
  doc.tree = {type: 'page', children: [
    {type: 'page-header', title: '요금 선택'},
    {type: 'pricing', title: '비교', children: [
      plan('Starter & Solo', '0원', ['개인 프로젝트', '기본 지원'], action('무료로 시작')),
      plan('Team', '19,900원', ['팀 협업', '백업 <자동>', '우선 지원'], action('팀 선택', 'primary'),
        {period: '월', description: '팀 & 프로젝트', featured: 'yes'}),
    ]},
  ]};
  return doc;
};
const pricing = doc => doc.tree.children[1];
const reject = (mutate, code, path) => {
  const doc = fixture();
  mutate(doc);
  const result = validateBlueprint(doc);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.code === code && (!path || e.path === path)),
    `${code} ${path ?? ''}: ${JSON.stringify(result.errors)}`);
  assert.throws(() => compile(doc), /Invalid blueprint/);
};
const cardsOf = html => [...html.matchAll(/<article[^>]*class="kit-plan"( data-featured="yes")?>([\s\S]*?)<\/article>/g)];

test('embedded pricing renders two distinct complete plans, one featured, with escaped text, CTA and shared responsive CSS', () => {
  const doc = fixture();
  assert.equal(validateBlueprint(doc).valid, true);
  const {html, css} = compile(doc);
  assert.match(html, /<section[^>]*class="kit-pricing" aria-labelledby="([^"]+)"><h2 id="\1">비교<\/h2><div class="kit-plans" data-count="2"/);
  const cards = cardsOf(html);
  assert.equal(cards.length, 2);
  assert.equal(cards[0][1], undefined);
  assert.equal(cards[1][1], ' data-featured="yes"');
  const [first, second] = cards.map(c => c[2]);
  assert.match(first, /<h3[^>]*>Starter &amp; Solo<\/h3>/);
  assert.match(first, /<p class="kit-price"[^>]*>0원<\/p>/);
  assert.match(first, /<ul>[\s\S]*개인 프로젝트<\/li>[\s\S]*기본 지원<\/li><\/ul>/);
  assert.match(first, /<a[^>]*class="kit-button"[^>]*data-variant="secondary"[^>]*>무료로 시작<\/a>/);
  assert.doesNotMatch(first, /kit-badge|kit-plan-desc|kit-muted/);
  assert.match(second, /<span class="kit-badge" data-tone="brand">추천<\/span>/);
  assert.match(second, /<h3[^>]*>Team<\/h3>/);
  assert.match(second, /<p class="kit-price"[^>]*>19,900원 <span class="kit-muted">\/ 월<\/span><\/p>/);
  assert.match(second, /<p class="kit-plan-desc">팀 &amp; 프로젝트<\/p>/);
  assert.match(second, /<ul>[\s\S]*팀 협업<\/li>[\s\S]*백업 &lt;자동&gt;<\/li>[\s\S]*우선 지원<\/li><\/ul>/);
  assert.match(second, /<a[^>]*class="kit-button"[^>]*data-variant="primary"[^>]*>팀 선택<\/a>/);
  assert.equal((html.match(/class="kit-badge" data-tone="brand">추천/g) ?? []).length, 1);
  assert.doesNotMatch(html, /백업 <자동>/);
  assert.match(css, /\.kit-plans\{[^}]*display:grid[^}]*grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,250px\),1fr\)\)/);
  assert.match(css, /\.kit-plan\[data-featured\]\{[^}]*border:2px solid var\(--kit-action\)/);
  assert.match(css, /\.kit-plan \.kit-button\{width:100%\}/);
  delete pricing(doc).children[1].featured;
  const ordinary = cardsOf(compile(doc).html);
  assert.equal(ordinary.length, 2);
  assert.ok(ordinary.every(c => !c[1] && !c[2].includes('kit-badge')));
});

test('embedded pricing validation rejects duplicate featured/primary, wrong parent, and malformed plan data', () => {
  reject(doc => { pricing(doc).children[0].featured = 'yes'; }, 'FEATURED_PLAN', '$.tree.children[1]');
  reject(doc => { pricing(doc).children[0].action.variant = 'primary'; }, 'PRIMARY_ACTION', '$.tree.children[1]');
  reject(doc => { doc.tree.children[1] = pricing(doc).children[0]; }, 'CHILD_TYPE', '$.tree.children[1].type');
  reject(doc => { delete pricing(doc).children[0].price; }, 'REQUIRED', '$.tree.children[1].children[0].price');
  reject(doc => { pricing(doc).children[0].featured = 'no'; }, 'ENUM', '$.tree.children[1].children[0].featured');
  reject(doc => { pricing(doc).children[0].features = ['하나']; }, 'ARRAY_LENGTH', '$.tree.children[1].children[0].features');
});

test('component:plan registry records direct nested-render/validation evidence without a fabricated standalone example', () => {
  assert.equal(nodeSpecs.plan.example, null);
  const m = catalogRegistry().get('component:plan');
  assert.deepEqual(m.structure.parents, ['component:pricing']);
  assert.deepEqual(m.examples, []);
  assert.equal(m.render.key, 'plan');
  assert.equal(m.quality.status, 'verified');
  assert.deepEqual(m.quality.evidence, [
    'tests/plan-card-quality.test.mjs:36',
    'tests/plan-card-quality.test.mjs:68',
  ]);
});
