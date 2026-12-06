#!/usr/bin/env node
// Explicit opt-in measurement. Do not count registrations as successful assembly.
import {chartPresetMaterials} from '../src/materials/chart-presets.mjs';
import {assembleDesign, compileBlueprint} from '../src/service/index.mjs';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const filter = args.find(a => a !== '--strict');
const presets = chartPresetMaterials.filter(m => !filter || m.id === filter);
if (!presets.length) throw new Error('Unknown chart preset: ' + filter);
const rows = [];
for (const material of presets) {
  const r = assembleDesign({purpose: 'work-dashboard', pattern: 'dashboard-grid', candidates: 1, content: {charts: [{preset: material.id}]}}, {include: ['html', 'css', 'standalone', 'blueprint']});
  if (!r.ok) { rows.push({id: material.id, kind: material.ext.chartKind, ok: false, errors: r.errors}); continue; }
  const v = r.value.candidates[0].value;
  const marker = 'data-kind="' + material.ext.chartKind + '"';
  const replay = compileBlueprint(JSON.parse(JSON.stringify(v.blueprint)), {include: ['html', 'css']});
  const rendered = v.standalone.includes(marker) && v.standalone.includes('<svg');
  const replayed = replay.ok && replay.value.html === v.standalone && replay.value.css === v.css;
  rows.push({id: material.id, kind: material.ext.chartKind, ok: rendered && replayed, rendered, replayed, errors: replay.ok ? [] : replay.errors});
}
const passed = rows.filter(r => r.ok).length;
console.log(JSON.stringify({registered: chartPresetMaterials.length, tested: rows.length, passed, failed: rows.length - passed, rows}, null, 2));
if (strict && passed !== rows.length) process.exitCode = 1;
