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
  // A decorative SVG elsewhere in the page is not evidence of a rendered chart.
  const figures = [...v.standalone.matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/g)].map(match => match[0]);
  const rendered = figures.some(figure => figure.slice(0, figure.indexOf('>')).includes(marker) && /<svg\b[^>]*role="img"/.test(figure));
  const walk = node => node && typeof node === 'object' && (node.type === 'chart' && node.kind === material.ext.chartKind || (node.children ?? []).some(walk));
  const planned = !!walk(v.blueprint.tree);
  const replayed = replay.ok && replay.value.html === v.standalone && replay.value.css === v.css;
  rows.push({id: material.id, kind: material.ext.chartKind, ok: planned && rendered && replayed, planned, rendered, replayed, errors: replay.ok ? [] : replay.errors});
}
const passed = rows.filter(r => r.ok).length;
console.log(JSON.stringify({registered: chartPresetMaterials.length, tested: rows.length, passed, failed: rows.length - passed, rows}, null, 2));
if (strict && passed !== rows.length) process.exitCode = 1;
