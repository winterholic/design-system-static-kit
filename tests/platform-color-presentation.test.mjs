import test from 'node:test';
import assert from 'node:assert/strict';
import * as service from '../src/service/index.mjs';
import {listAllMaterials} from '../apps/web/features/platform/material-library.mjs';
import {colorOklch} from '../src/platform/color.mjs';

const palettes = listAllMaterials(service.listPlatformMaterials, 'palette');

test('selected palette metadata reads all 210 registered palettes without changing their source records', () => {
  assert.equal(palettes.length, 210);
  assert.equal(typeof service.getPaletteMetadata, 'function');
  for (const row of palettes) {
    const result = service.getPaletteMetadata({id: row.id});
    assert.equal(result.ok, true, row.id);
    const value = result.value;
    const original = service.getPlatformMaterial({id: row.id});
    assert.equal(original.ok, true, row.id);
    assert.deepEqual(value.palette.seeds, original.value.seeds, `${row.id} keeps original seed values and order`);
    assert.equal(value.palette.id, original.value.id);
    assert.equal(value.palette.source.origin, original.value.source.origin);
    assert.equal(value.palette.source.license, original.value.source.license);
    assert.ok(value.palette.contexts.length > 0, row.id);
    assert.ok(value.palette.preferredSets.length > 0, row.id);
    assert.deepEqual(value.candidates.brand, {slot:'brand',hex:original.value.seeds.brand,roles:value.roleMapping.brand});
    assert.deepEqual(value.candidates.secondary, {slot:'accent',hex:original.value.seeds.accent,roles:value.roleMapping.accent});
    assert.deepEqual(value.candidates.accent, {slot:'accent',hex:original.value.seeds.accent,roles:value.roleMapping.accent});
    assert.deepEqual(value.candidates.neutral, {slot:'neutral',hex:original.value.seeds.neutral,roles:value.roleMapping.neutral});
    assert.deepEqual(Object.keys(value.colors), ['brand', 'neutral', 'accent', 'success', 'warning', 'danger', 'info']);
    for (const [slot, color] of Object.entries(value.colors)) {
      assert.equal(color.hex, original.value.seeds[slot], `${row.id}.${slot} uses original seed`);
      assert.ok(Number.isFinite(color.oklch.L) && color.oklch.L >= 0 && color.oklch.L <= 1, `${row.id}.${slot} L`);
      assert.ok(Number.isFinite(color.oklch.C) && color.oklch.C >= 0, `${row.id}.${slot} C`);
      assert.ok(color.oklch.h === null || (Number.isFinite(color.oklch.h) && color.oklch.h >= 0 && color.oklch.h < 360), `${row.id}.${slot} h`);
      assert.ok(Array.isArray(value.roleMapping[slot]) && value.roleMapping[slot].length > 0, `${row.id}.${slot} role mapping`);
    }
    assert.ok(['neutral', 'monochromatic', 'analogous', 'split-complementary', 'complementary', 'triadic', 'mixed'].includes(value.harmony.type), row.id);
    assert.ok(['neutral', 'soft', 'balanced', 'vivid'].includes(value.saturation.class), row.id);
    assert.equal(value.palette.tone, original.value.tone, `${row.id} keeps its registered tone`);
  }
});

test('OKLCH traits handle neutral colors, hue wraparound, and mixed palettes deterministically', () => {
  const black = colorOklch('#000000');
  const gray = colorOklch('#808080');
  const white = colorOklch('#FFFFFF');
  assert.equal(black.h, null);
  assert.equal(gray.h, null);
  assert.equal(white.h, null);
  assert.equal(black.L, 0);
  assert.ok(Math.abs(white.L - 1) < 1e-6);
  const redA = colorOklch('#FF0000');
  const redB = colorOklch('#FF0010');
  assert.ok(Math.min(Math.abs(redA.h-redB.h), 360-Math.abs(redA.h-redB.h)) < 5);
  const mixed = service.getPaletteMetadata({id:'palette:zinc-minimal'});
  assert.equal(mixed.ok, true);
  assert.equal(mixed.value.palette.group, 'neutral');
  assert.equal(mixed.value.harmony.type, 'mixed');
  const neutralHarmony = palettes.map(row => service.getPaletteMetadata({id:row.id}).value).find(value => value.harmony.type === 'neutral');
  assert.ok(neutralHarmony, 'the actual registry includes a neutral-harmony palette');
  assert.ok(palettes.some(row => service.getPaletteMetadata({id:row.id}).value.harmony.type === 'mixed'), 'mixed palettes are classified from registered colors');
  assert.deepEqual(mixed.value, service.getPaletteMetadata({id:'palette:zinc-minimal'}).value);
});

test('palette metadata read rejects unknown ids and malformed arguments without widening list or proposal contracts', () => {
  assert.equal(service.getPaletteMetadata({id:'palette:not-registered'}).ok, false);
  assert.equal(service.getPaletteMetadata({id:'palette:static-kit', colors:true}).ok, false);
  assert.equal(service.listPlatformMaterials({kind:'palette', fields:['oklch'], limit:1}).ok, false);
  const proposal = service.proposeSubtokenSets({palette:'palette:static-kit'});
  assert.equal(proposal.ok, true);
  assert.equal(proposal.value.candidates.length + proposal.value.rejected.length, 25);
});
