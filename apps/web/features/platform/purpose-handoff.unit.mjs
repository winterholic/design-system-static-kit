import test from 'node:test';
import assert from 'node:assert/strict';
import * as service from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';
import {evaluatePurposeStudioHandoff, readCQ, requestFor, contentOf} from './purpose-handoff.mjs';
import {shortId} from './labels.mjs';

const listed = listAllMaterials(service.listPlatformMaterials, 'purpose-family');
const families = listed.map(row => service.getPlatformMaterial({id: row.id}).value);

const registry = {
  families,
  visuals: listAllMaterials(service.listPlatformMaterials, 'family').map(x => x.id),
  palettes: listAllMaterials(service.listPlatformMaterials, 'palette').map(x => x.id),
  sets: listAllMaterials(service.listPlatformMaterials, 'subtoken-set').map(x => x.id),
  types: listAllMaterials(service.listPlatformMaterials, 'type-system').map(x => x.id),
};

test('125 registered purpose families evaluate deterministically: exactly 49 allowed and 76 denied for Studio handoff', () => {
  assert.equal(families.length, 125, 'Total 125 purpose families registered');

  const evaluations = families.map(family => ({
    id: family.id,
    ...evaluatePurposeStudioHandoff({family, service, registry}),
  }));

  const allowed = evaluations.filter(e => e.allowed);
  const denied = evaluations.filter(e => !e.allowed);

  assert.equal(allowed.length, 49, `Expected 49 allowed, got ${allowed.length}`);
  assert.equal(denied.length, 76, `Expected 76 denied, got ${denied.length}`);

  // Allowed families must have accepted handoff with 0 pcontentIssues and preserve purpose ID in Core HTML output
  for (const item of allowed) {
    assert.ok(item.handoff, `${item.id} must have handoff object`);
    assert.equal(item.handoff.normalized.pcontentIssues.length, 0, `${item.id} must have 0 content issues`);
    assert.equal(item.handoff.result.ok, true, `${item.id} Core assembleDesign result must be ok`);

    const short = shortId(item.id);
    const preservesHtml = item.handoff.result.value.candidates.every(c => c.value.html.includes(`data-purpose="${short}"`));
    assert.ok(preservesHtml, `${item.id} Core HTML output preserves data-purpose="${short}"`);
  }

  // Denied families must report a valid handoffReason
  for (const item of denied) {
    assert.ok(item.handoffReason, `${item.id} must report handoff failure reason`);
  }
});

test('purpose handoff preserves defaults and example content through the shared evaluation boundary', () => {
  const sample = families.find(f => f.id === 'purpose:card.kpi');
  assert.ok(sample, 'purpose:card.kpi exists');

  const evaluated = evaluatePurposeStudioHandoff({family: sample, service, registry});
  assert.equal(evaluated.allowed, true);
  assert.equal(evaluated.handoff.request.components[0].purpose, 'purpose:card.kpi');
  assert.deepEqual(evaluated.handoff.request.components[0].variant, {layout: sample.defaults.layout, trend: sample.defaults.trend});
  assert.deepEqual(evaluated.handoff.request.components[0].props, {size: sample.defaults.size, behavior: sample.defaults.behavior, state: sample.defaults.state});
  assert.deepEqual(evaluated.handoff.request.components[0].content, sample.example.content);
});

test('shared handoff parser preserves typed shortcut arrays into the accepted Studio request', () => {
  const shortcut = families.find(f => f.id === 'purpose:info.keyboard-shortcut');
  assert.ok(shortcut, 'keyboard shortcut family exists');
  const arrays = [['A|B', 'K'], ['  Ctrl  ', 'K'], ['x'.repeat(120), 'y'.repeat(120)]];

  for (const keys of arrays) {
    const cq = readCQ({c_keys: JSON.stringify(keys)}, shortcut, registry);
    assert.deepEqual(contentOf(shortcut, cq).keys, keys, 'detail URL parser keeps exact array elements');
    const evaluated = evaluatePurposeStudioHandoff({family: shortcut, cq, service, registry});
    assert.equal(evaluated.detailCore.ok, true, 'Core accepts the exact detail request');
    assert.deepEqual(evaluated.handoff.normalized.pcontent.keys, keys, 'Studio recovery state keeps exact values');
    assert.deepEqual(evaluated.handoff.request.components[0].content.keys, keys, 'shared evaluator submits exact values to Core');
    assert.equal(evaluated.handoff.result.ok, true, 'Studio Core accepts the exact values');
  }
});
