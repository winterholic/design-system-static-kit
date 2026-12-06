#!/usr/bin/env node
// Opt-in audit: report actual single-instance assembly, without modifying the default
// generated baseline or adding a full catalog scan to normal CI.
import * as service from '../src/service/index.mjs';
import {listAllMaterials} from '../apps/web/features/platform/material-library.mjs';
import {evaluatePurposeStudioHandoff, readCQ} from '../apps/web/features/platform/purpose-handoff.mjs';
import {HANDOFF_BASELINE} from '../apps/web/features/platform/purpose-handoff-data.mjs';

const listed = listAllMaterials(service.listPlatformMaterials, 'purpose-family');
const families = listed.map(row => {
  const detail = service.getPlatformMaterial({id: row.id});
  if (!detail.ok) throw new Error('Cannot read ' + row.id);
  return detail.value;
});
if (!families.length) throw new Error('Empty purpose-family registry');
const registry = {
  families,
  visuals: listAllMaterials(service.listPlatformMaterials, 'family').map(row => row.id),
  palettes: listAllMaterials(service.listPlatformMaterials, 'palette').map(row => row.id),
  sets: listAllMaterials(service.listPlatformMaterials, 'subtoken-set').map(row => row.id),
  types: listAllMaterials(service.listPlatformMaterials, 'type-system').map(row => row.id),
};
const filter = process.argv[2];
const selected = filter ? families.filter(f => f.id === filter) : families;
if (!selected.length) throw new Error('Unknown purpose-family: ' + filter);
const rows = selected.map(family => {
  const cq = readCQ({placement: 'single-auto'}, family, registry);
  const evaluated = evaluatePurposeStudioHandoff({family, cq, service, registry});
  const handoff = evaluated.handoff;
  if (evaluated.allowed) {
    const output = handoff.result.value.candidates[0].value;
    const marker = 'data-purpose="' + family.id.slice('purpose:'.length) + '"';
    if (!output.html.includes(marker)) throw new Error('Missing purpose marker for ' + family.id);
    const replay = service.compileBlueprint(output.blueprint, {include: ['html', 'css']});
    if (!replay.ok || !replay.value.html.includes(marker)) throw new Error('Blueprint replay failed for ' + family.id);
  }
  return {
    id: family.id,
    legacyBaselineAllowed: HANDOFF_BASELINE[family.id]?.allowed ?? null,
    detailAccepted: evaluated.detailAccepted,
    singleAllowed: evaluated.allowed,
    placement: handoff ? {purpose: handoff.request.purpose, pattern: handoff.request.pattern, slot: handoff.request.components[0].slot} : null,
    attempts: evaluated.handoffAttempts.map(attempt => ({
      purpose: attempt.request?.purpose, pattern: attempt.request?.pattern, slot: attempt.request?.components?.[0]?.slot,
      ok: attempt.result?.ok === true && attempt.normalized.pcontentIssues.length === 0,
      errors: attempt.result?.ok === false ? attempt.result.errors : [],
    })),
    reason: evaluated.allowed ? null : evaluated.handoffReason,
  };
});
console.log(JSON.stringify({
  scope: filter ?? 'all registered purpose families',
  selection: 'default visual and content; single-instance placement; legacy comparison from committed baseline',
  total: rows.length,
  legacyBaselineAllowed: rows.filter(r => r.legacyBaselineAllowed === true).length,
  singleAllowed: rows.filter(r => r.singleAllowed).length,
  newlyReachable: rows.filter(r => r.singleAllowed && r.legacyBaselineAllowed === false).length,
  combinedReachable: rows.filter(r => r.singleAllowed || r.legacyBaselineAllowed === true).length,
  rows,
}, null, 2));
