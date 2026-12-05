import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPlatform, definePlatformMaterial} from '../src/platform/index.mjs';
import {platformEnv} from '../src/platform/compile.mjs';
import {getMaterial, getPlatformMaterial} from '../src/service/index.mjs';

const {graph} = platformEnv();
const type = 'consumes-token';

test('surface color consumption identifies the CSS generator for each reference', () => {
  const id = 'surface:glow-glass';
  const action = 'color-token:semantic.action';
  const border = 'color-token:semantic.border';
  const rule = 'color-token:semantic.rule';
  const outgoing = new Map(graph.from(id, {type}).map(edge => [edge.to, edge]));

  for (const target of [action, border]) {
    assert.match(outgoing.get(target)?.evidence ?? '', /#surfaceScopeCSS/);
    assert.ok(graph.to(target, {type}).includes(outgoing.get(target)));
    assert.ok(graph.between(id, target).includes(outgoing.get(target)));
  }
  assert.match(outgoing.get(rule)?.evidence ?? '', /#surfaceCSS/);
  assert.doesNotMatch(outgoing.get(rule).evidence, /#surfaceScopeCSS/);
});

test('visual family CSS references resolve to existing semantic and state tokens', () => {
  const tests = [
    ['family:quiet', 'color-token:semantic.border', '--kit-border'],
    ['family:quiet', 'color-token:semantic.surface', '--kit-surface'],
    ['family:soft', 'color-token:state.card-hover', '--kit-card-hover'],
  ];
  for (const [id, target, variable] of tests) {
    const base = getPlatformMaterial({id});
    assert.ok(base.value.edges.from.every(edge => edge.type !== type), id);
    const selected = getPlatformMaterial({id, includeStructural: true});
    const edge = selected.value.edges.from.find(edge => edge.type === type && edge.to === target);
    assert.ok(edge, `${id} → ${target}`);
    assert.ok(edge.reason.includes(variable), variable);
    assert.equal(edge.priority, 0);
    assert.equal(getMaterial({id: target}).ok, true, target);
  }
});

test('every color consumption edge has a canonical target and leaves compatibility evidence intact', () => {
  const edges = graph.edges().filter(edge => edge.type === type);
  assert.ok(edges.length > 0);
  for (const target of new Set(edges.map(edge => edge.to))) {
    assert.equal(getMaterial({id: target}).ok, true, target);
  }
  for (const edge of edges) {
    assert.ok(!graph.evaluate([edge.from, edge.to]).applied.includes(edge));
  }
});

test('registration of an existing family with no renderable shape keeps its structural data queryable', () => {
  const familyId = 'family:unconfigured-test';
  const {registry, graph: customGraph} = createPlatform({records: [definePlatformMaterial({
    id: familyId, kind: 'family', label: '미설정', shape: {}, density: 'comfortable', states: [],
    members: {'base-component:button-control': {preset: {}, open: [], needs: {}}},
  })]});
  assert.ok(registry.has(familyId));
  assert.equal(customGraph.from(familyId, {type: 'composes'})[0].to, 'base-component:button-control');
  assert.deepEqual(customGraph.from(familyId, {type}), []);
});
