import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {DOMAIN_CONTEXTS} from '../src/platform/domain-context.mjs';
import {assembleDesign, getPlatformMaterial} from '../src/service/index.mjs';

// The layout choice is a different page pattern where registered, or a different page width
// on the two landing contexts that share the single marketing-landing pattern.
const landingLayout = {width: 'wide'};
const layout = pattern => ({pattern});
const cases = [
  ['saas-landing', 'marketing-landing', 'mkt-launch', landingLayout, 'sections', 2, ['card.feature', 'card.pricing'], 'editorial'],
  ['marketing', 'marketing-landing', 'mkt-expressive', landingLayout, 'sections', 2, ['card.feature', 'card.pricing'], 'editorial'],
  ['erp', 'erp-workspace', 'work-enterprise-formal', layout('dashboard-grid'), 'work', 2, ['card.activity', 'card.article'], 'quiet'],
  ['crm', 'dashboard-grid', 'work-product-neutral', layout('erp-workspace'), 'kpis', 2, ['card.activity', 'card.comparison'], 'quiet'],
  ['pms', 'erp-workspace', 'work-console', layout('dashboard-grid'), 'work', 2, ['card.activity', 'card.article'], 'quiet'],
  ['admin', 'admin-settings', 'work-dev-console', layout('dashboard-grid'), ['panels', 'status'], 1, ['card.profile', 'feedback.callout'], 'quiet'],
  ['finance', 'dashboard-grid', 'work-finance-banking', layout('erp-workspace'), 'kpis', 2, ['card.activity', 'card.comparison'], 'bold'],
  ['analytics', 'dashboard-grid', 'work-insight', layout('erp-workspace'), 'kpis', 2, ['card.activity', 'card.comparison'], 'quiet'],
  ['commerce', 'commerce-listing', 'shop-catalog', layout('commerce-detail'), 'catalog', 2, ['card.activity', 'card.comparison'], 'editorial'],
  ['editorial', 'editorial-article', 'doc-magazine', layout('docs-reference'), 'aside', 1, ['feedback.callout', 'feedback.circular-progress'], 'bold'],
  ['docs', 'docs-reference', 'doc-dev-docs', layout('editorial-article'), 'body', 1, ['form.auth', 'form.checkbox'], 'bold'],
  ['devtool', 'dashboard-grid', 'work-dev-monitor', layout('erp-workspace'), 'kpis', 2, ['card.activity', 'card.comparison'], 'quiet'],
  ['mobile-app', 'mobile-navigation', 'mobile-friendly', layout('dashboard-grid'), 'items', 1, ['card.product', 'card.activity'], 'quiet'],
  ['social', 'editorial-article', 'mobile-feed', layout('docs-reference'), 'aside', 1, ['feedback.callout', 'feedback.circular-progress'], 'quiet'],
  ['education', 'docs-reference', 'doc-edu-learning', layout('editorial-article'), 'body', 1, ['form.auth', 'form.checkbox'], 'bold'],
  ['wellness', 'dashboard-grid', 'work-insight', layout('erp-workspace'), 'kpis', 2, ['card.activity', 'card.comparison'], 'bold'],
];

const fingerprint = ({html, css}) => createHash('sha256').update(html).update('\0').update(css).digest('hex');

function assemble(request) {
  const result = assembleDesign(request, {include: ['html', 'css', 'blueprint']});
  assert.equal(result.ok, true, JSON.stringify({request, errors: result.errors?.slice(0, 3)}));
  assert.equal(result.value.plan.domainContext, request.domainContext);
  const {selection, value} = result.value.candidates[0];
  return {selection, value, plan: result.value.plan, fingerprint: fingerprint(value)};
}

function pageComponents(id, slot, count) {
  const result = getPlatformMaterial({id});
  assert.equal(result.ok, true, id);
  return Array.from({length: count}, (_, index) => ({
    purpose: id, slot, id: 'axis-' + (index + 1), content: result.value.example.content,
  }));
}

test('The five-axis output cases cover each registered domain exactly once', () => {
  assert.deepEqual(cases.map(([id]) => id).sort(), Object.keys(DOMAIN_CONTEXTS).sort());
});

for (const [domainContext, pattern, typography, layoutOverride, slots, count, purposes, family] of cases) {
  test(domainContext + ' changes the actual assembled output on each independent axis', () => {
    const {purpose} = DOMAIN_CONTEXTS[domainContext];
    const request = {purpose, domainContext, pattern, candidates: 1, content: {title: 'Static Kit domain axis fixture'}};
    const base = assemble(request);
    const palette = assemble({...request, palette: 'palette:static-kit'});
    assert.equal(palette.selection.palette, 'palette:static-kit');
    assert.notEqual(palette.fingerprint, base.fingerprint, 'palette changes output');

    const type = assemble({...request, typeSystem: 'type-system:' + typography});
    assert.equal(type.selection.typeSystem, 'type-system:' + typography);
    assert.notEqual(type.fingerprint, base.fingerprint, 'typography changes output');

    const changedLayout = assemble({...request, ...layoutOverride});
    if ('pattern' in layoutOverride) assert.equal(changedLayout.plan.pattern, layoutOverride.pattern);
    else assert.equal(changedLayout.plan.axes.width, layoutOverride.width);
    assert.notEqual(changedLayout.fingerprint, base.fingerprint, 'page layout changes output');

    // A card can accompany a navigation list, while a card alone does not satisfy the listing contract.
    const componentRequest = domainContext === 'mobile-app' ? {
      ...request, content: {...request.content, list: {
        title: '저장한 장소', items: [{title: '북쪽 산책길'}, {title: '오후 산책길'}],
      }},
    } : request;
    const [first, second] = purposes.map((name, index) => {
      const id = 'purpose:' + name;
      const input = {...componentRequest, components: pageComponents(id, Array.isArray(slots) ? slots[index] : slots, count)};
      const actual = assemble(input);
      assert.equal(actual.value.blueprint.materials.purposes.filter(item => item.id === id).length, count, id);
      return {input, actual};
    });
    assert.notEqual(first.actual.fingerprint, second.actual.fingerprint, 'component choice changes output');

    const visual = 'family:' + family;
    const styled = assemble({...first.input, families: [visual]});
    assert.ok(styled.value.blueprint.materials.purposes.some(item => item.id === first.input.components[0].purpose && item.visual === visual));
    assert.notEqual(styled.fingerprint, first.actual.fingerprint, 'same component with a different visual family changes output');
    if (domainContext === 'mobile-app') assert.match(styled.value.html, /북쪽 산책길/);
  });
}
