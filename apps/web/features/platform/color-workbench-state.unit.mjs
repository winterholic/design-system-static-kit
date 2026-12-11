import test from 'node:test';
import assert from 'node:assert/strict';
import {colorWorkbenchHref, filterPalettesBySaturation, normalizeMaterialId, normalizeSeedInput, preferredPaletteContexts, readColorWorkbenchQuery, readColorWorkbenchTab, designTokenName, visiblePalettePage, resolveColorSet, colorRoleSwatches, readSetComparison} from './color-workbench-state.mjs';
import * as core from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';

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

test('saturation filtering uses Core classification for all 210 palettes, including neutral and blue counterexamples', () => {
  const palettes = listAllMaterials(core.listPlatformMaterials, 'palette').map(row => {
    const metadata = core.getPaletteMetadata({id:row.id});
    assert.equal(metadata.ok, true, row.id);
    return {id:row.id, saturation:metadata.value.saturation.class};
  });
  assert.equal(palettes.length, 210);
  for (const saturation of ['neutral','soft','balanced','vivid']) {
    assert.deepEqual(
      filterPalettesBySaturation(palettes, saturation).map(row=>row.id),
      palettes.filter(row=>row.saturation===saturation).map(row=>row.id),
      `${saturation} filter matches Core metadata`,
    );
  }
  assert.equal(palettes.find(row=>row.id==='palette:zinc-minimal').saturation, 'balanced');
  assert.equal(palettes.find(row=>row.id==='palette:aegean-sea').saturation, 'balanced');
  assert.ok(filterPalettesBySaturation(palettes, 'neutral').length > 0, 'neutral class remains filterable');
});

test('seed input accepts the Core limit and preserves an extra value for a count error', () => {
  assert.deepEqual(normalizeSeedInput('#12abEF, #223344 #445566'), {seeds:['#12ABEF','#223344','#445566'], invalid:[], enough:true});
  assert.deepEqual(normalizeSeedInput('#12abef #223344'), {seeds:['#12ABEF','#223344'], invalid:[], enough:false});
  assert.deepEqual(normalizeSeedInput('#12345g #223344 #445566'), {seeds:['#12345G','#223344','#445566'], invalid:['#12345G'], enough:true});
  assert.equal(normalizeSeedInput(Array(12).fill('#123456').join(' ')).seeds.length, 7);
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

test('an explicit tab overrides the default tab of every legacy entry', () => {
  assert.equal(readColorWorkbenchTab('custom', 'tokens'), 'tokens');
  assert.equal(readColorWorkbenchTab('detail', 'unknown'), 'sets');
  assert.equal(readColorWorkbenchTab('custom', ''), 'custom');
});

test('design token names preserve Core aliases as separate keys', () => {
  const entries = ['--kit-action-hover', '--kit-actionHover', '--kit-action-active', '--kit-actionActive'];
  assert.deepEqual(entries.map(designTokenName), ['action-hover', 'actionHover', 'action-active', 'actionActive']);
});

test('new browse links do not select a default set, but legacy URLs do',()=>{
  assert.equal(resolveColorSet('', ['subtoken-set:standard'], '1'), '');
  assert.equal(resolveColorSet('', ['subtoken-set:standard']), 'subtoken-set:standard');
  assert.equal(resolveColorSet('subtoken-set:explicit', ['subtoken-set:standard'], '1'), 'subtoken-set:explicit');
  assert.equal(resolveColorSet('', [], ''), '');
  assert.equal(colorWorkbenchHref('/materials/color',{palette:'ocean-cool',tab:'sets',browse:'1'}), '/materials/color?palette=ocean-cool&tab=sets&browse=1');
});
test('comparison swatches preserve exact Core role values and omit absent roles',()=>{
  assert.deepEqual(colorRoleSwatches({'--kit-canvas':'#F1F2F3','--kit-action':'#123456','--kit-accent':'invalid','--kit-other':'#FFFFFF'}),[{key:'--kit-canvas',label:'배경',value:'#F1F2F3'},{key:'--kit-action',label:'주요 동작',value:'#123456'}]);
});

test('explicit set comparison is bounded, ordered, compatible and replayable without selecting an assembly',()=>{
  const candidates=['subtoken-set:standard','subtoken-set:analytics','subtoken-set:editorial-warm'];
  assert.deepEqual(readSetComparison('unknown,subtoken-set:analytics,analytics,standard,editorial-warm',candidates),['analytics','standard']);
  assert.deepEqual(readSetComparison('rejected,unknown',candidates),[]);
  assert.deepEqual(readSetComparison('analytics,standard',[]),[]);
  const href=colorWorkbenchHref('/materials/color',{palette:'ocean-cool',tab:'sets',browse:'1',compare:'analytics,standard'});
  assert.equal(new URL(href,'https://kit.invalid').searchParams.get('set'),null);
  assert.equal(readColorWorkbenchQuery(href.split('?')[1]).compare,'analytics,standard');
});
