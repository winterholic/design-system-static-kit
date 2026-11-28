import test from 'node:test';
import assert from 'node:assert/strict';
import {colorWorkbenchHref, normalizeMaterialId, normalizeSeedInput, preferredPaletteContexts, readColorWorkbenchQuery, visiblePalettePage} from './color-workbench-state.mjs';

test('visible palette page clamps to 24 records and keeps a stable selected page', () => {
  const rows = Array.from({length: 210}, (_, i) => ({id: String(i)}));
  assert.equal(visiblePalettePage(rows, 1).length, 24);
  assert.deepEqual(visiblePalettePage(rows, 9).map(x => x.id), ['192','193','194','195','196','197','198','199','200','201','202','203','204','205','206','207','208','209']);
  assert.deepEqual(visiblePalettePage(rows, 50).map(x => x.id), visiblePalettePage(rows, 9).map(x => x.id));
});

test('workbench links retain palette, set, mode, tab, filters and page through legacy entries', () => {
  assert.equal(colorWorkbenchHref('/materials/color', {palette:'ocean-cool',set:'standard',mode:'dark',tab:'sets',q:'ocean',group:'blue-cyan',tone:'vivid',context:'dashboard',page:'2'}), '/materials/color?palette=ocean-cool&set=standard&mode=dark&tab=sets&q=ocean&group=blue-cyan&tone=vivid&context=dashboard&page=2');
  assert.equal(colorWorkbenchHref('/materials/palettes/custom', {seeds:'#fff #000',tab:'custom'}), '/materials/palettes/custom?tab=custom&seeds=%23fff+%23000');
});

test('direct URL and refresh restore all workbench filters and pagination', () => {
  assert.deepEqual(readColorWorkbenchQuery('?tab=library&q=blue&group=blue-cyan&tone=mid&saturation=vivid&context=dashboard&page=2'), {
    q:'blue', group:'blue-cyan', tone:'mid', saturation:'vivid', context:'dashboard', page:'2',
  });
});

test('seed input is bounded, accepts 3 to 8 six-digit hex values and preserves invalid values for feedback', () => {
  assert.deepEqual(normalizeSeedInput('#12abEF, #223344 #445566'), {seeds:['#12ABEF','#223344','#445566'], invalid:[], enough:true});
  assert.deepEqual(normalizeSeedInput('#12abef #223344'), {seeds:['#12ABEF','#223344'], invalid:[], enough:false});
  assert.deepEqual(normalizeSeedInput('#12345g #223344 #445566'), {seeds:['#12345G','#223344','#445566'], invalid:['#12345G'], enough:true});
  assert.equal(normalizeSeedInput(Array(12).fill('#123456').join(' ')).seeds.length, 8);
});

test('material query values accept both legacy short IDs and prefixed Core IDs', () => {
  assert.equal(normalizeMaterialId('subtoken-set','standard'),'subtoken-set:standard');
  assert.equal(normalizeMaterialId('subtoken-set','subtoken-set:standard'),'subtoken-set:standard');
});

test('palette contexts come from Core preferred subtoken-set metadata, with registry contexts as fallback', () => {
  const rows=[{id:'subtoken-set:analytics',contexts:['dashboard','data']},{id:'subtoken-set:standard',contexts:['general','dashboard']}];
  const relations=[{type:'prefers',to:'subtoken-set:analytics'},{type:'avoids',to:'subtoken-set:standard'},{type:'prefers',to:'missing'}];
  assert.deepEqual(preferredPaletteContexts(relations,rows,['any']),['dashboard','data']);
  assert.deepEqual(preferredPaletteContexts([{type:'avoids',to:'subtoken-set:analytics'}],rows,['any']),['any']);
});
