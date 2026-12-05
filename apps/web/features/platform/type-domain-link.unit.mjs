import test from 'node:test';
import assert from 'node:assert/strict';
import {studioForTypeSystem} from '../materials/studio-link.ts';
import {SCENARIOS, typeDomainContext, typeDomainScenario} from './type-scenarios.mjs';

test('type-system Studio links preserve the exact purpose, domain context, and mode used by the Core request', () => {
  const cases = [
    ['type-system:doc-edu-friendly', 'education'],
    ['type-system:mobile-friendly', 'mobile-app'],
    ['type-system:work-exp-brutalist', 'admin'],
    ['type-system:work-product-humanist', 'editorial'],
    ['type-system:work-product-soft', 'erp'],
  ];
  for (const [id, domainContext] of cases) {
    const scenarioId = typeDomainScenario(domainContext);
    const scenario = SCENARIOS[scenarioId];
    const href = studioForTypeSystem(id, scenario.purpose, {domainContext, mode: 'dark'});
    const query = new URLSearchParams(href.split('?')[1]);
    assert.equal(query.get('purpose'), scenario.purpose);
    assert.equal(query.get('domainContext'), domainContext);
    assert.equal(query.get('type'), id.replace('type-system:', ''));
    assert.equal(query.get('mode'), 'dark');
  }
});

test('unmapped type-system Studio links retain their legacy URL shape', () => {
  const href = studioForTypeSystem('type-system:doc-essay', 'editorial-docs');
  const query = new URLSearchParams(href.split('?')[1]);
  assert.equal(query.get('purpose'), 'editorial-docs');
  assert.equal(query.get('type'), 'doc-essay');
  assert.equal(query.has('domainContext'), false);
  assert.equal(query.has('mode'), false);
});

test('domain helpers accept full and short IDs and leave unrelated systems unmapped', () => {
  assert.equal(typeDomainContext('doc-edu-friendly'), 'education');
  assert.equal(typeDomainContext('type-system:doc-edu-friendly'), 'education');
  assert.equal(typeDomainContext('type-system:doc-essay'), null);
});
