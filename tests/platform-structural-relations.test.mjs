import assert from 'node:assert/strict';
import {test} from 'node:test';
import {platformEnv} from '../src/platform/compile.mjs';

const {registry, graph} = platformEnv();

function assertTargets(type, pairs) {
  assert.ok(pairs.length > 0);
  const actual = graph.edges().filter(edge => edge.type === type);
  assert.deepEqual(actual.map(({from, to}) => [from, to]).sort(), pairs.sort());
  for (const edge of actual) {
    assert.ok(registry.has(edge.to), edge.to);
    assert.ok(edge.reason);
    assert.equal(edge.priority, 0);
    assert.ok(graph.from(edge.from, {type}).includes(edge));
    assert.ok(graph.to(edge.to, {type}).includes(edge));
    assert.ok(graph.between(edge.from, edge.to).includes(edge));
    assert.ok(!graph.evaluate([edge.from, edge.to]).applied.includes(edge));
  }
}

test('Depends On connects declared component dependencies to canonical platform IDs', () => {
  const pairs = registry.list('base-component').flatMap(base =>
    base.dependencies.map(id => [base.id, id.replace(/^component:/, 'base-component:')]));
  assertTargets('depends-on', pairs);
});

test('Composes connects every visual family to its declared base members', () => {
  const pairs = registry.list('family').flatMap(family =>
    Object.keys(family.members).map(id => [family.id, id]));
  assertTargets('composes', pairs);
});
