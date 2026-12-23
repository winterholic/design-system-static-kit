import {PageShell} from '@/shell/PageShell';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ENGINE_VERSION, CATALOG_VERSION} from '@/lib/api/preview-keys.mjs';
import {projectPaletteLibrary, verifiedPaletteIndex, paletteInventoryPayload} from './palette-library-index.mjs';
import {MaterialsNav} from '@/features/materials/MaterialsNav';
import {platformReady, materials, material, recommend, proposeSets, matchPaletteSets, selectedColorDetail, paletteMetadata, assembleDesign} from './platform.server';
import {first, shortId, readMode, PURPOSES} from './labels';
import {writeState} from './assemble-state';
import {normalizeMaterialId, normalizeSeedInput, preferredPaletteContexts, purposeForContexts, readColorWorkbenchQuery, readColorWorkbenchTab, resolveColorSet} from './color-workbench-state.mjs';
import {ColorWorkbench} from './ColorWorkbench';
import type {AssembleRequest, ColorDetailValue, Envelope, Material, ProposeValue} from './types';

export type ColorEntry = 'color' | 'palettes' | 'custom' | 'detail';
export const COLOR_PATHS = {color:'/materials/color', palettes:'/materials/palettes', custom:'/materials/palettes/custom'} as const;
type Query = Record<string, string | string[] | undefined>;

// Catalog records are immutable for a deployment. Cache the narrow list projection,
// not the selected palette, user seed input, or rendered page. A failed lookup
// must be retried rather than permanently publishing an incomplete catalog.
let libraryCache: {sets: Material[]; rows: Material[]; value: Material[]} | undefined;
function paletteLibrary(setRows: Material[]): Material[] {
  const paletteRows = materials('palette');
  if (libraryCache?.sets === setRows && libraryCache.rows === paletteRows) return libraryCache.value;
  // sync-static generates this projection from the same Core before every build.
  // Explicit file tracing includes it in deployment; direct dev or missing files
  // fall back to live Core without inventing or dropping materials.
  const expected = {engineVersion: ENGINE_VERSION, catalogVersion: CATALOG_VERSION,
    paletteIds: paletteRows.map(row => row.id), setIds: setRows.map(row => row.id)};
  for (const root of [process.cwd(), join(process.cwd(), 'apps/web')]) {
    try {
      const index = JSON.parse(readFileSync(join(root, 'public/palette-library-index.json'), 'utf8'));
      const value = verifiedPaletteIndex(index, expected) as Material[] | null;
      if (value && value.length && setRows.length) {
        libraryCache = {sets:setRows, rows:paletteRows, value};
        return value;
      }
    } catch { /* missing generated data: live fallback */ }
  }
  const {complete, palettes: projected} = projectPaletteLibrary(paletteRows, setRows, material, paletteMetadata);
  const palettes = projected as Material[];
  if (complete) libraryCache = {sets:setRows, rows:paletteRows, value:palettes};
  return palettes;
}

export async function ColorWorkbenchPage({entry, searchParams, paletteId, path:overridePath}: {entry:ColorEntry; searchParams:Promise<Query>; paletteId?:string; path?:string}) {
  const query = await searchParams;
  if (!platformReady()) return <PageShell eyebrow="Library · 색" title="색상 작업대"><MaterialsNav current="color" /><p role="status">Core 색상 서비스를 사용할 수 없습니다.</p></PageShell>;
  const setRows = materials('subtoken-set');
  const activeTab = readColorWorkbenchTab(entry, first(query.tab));
  const rawPalette = entry === 'detail' ? paletteId ?? '' : first(query.palette) ?? (entry === 'color' ? 'static-kit' : '');
  const paletteKey = rawPalette.startsWith('palette:') ? rawPalette : `palette:${rawPalette}`;
  const selectedPalette = rawPalette ? material(paletteKey) : undefined;
  const {palettes, paletteCount} = paletteInventoryPayload(activeTab, Boolean(selectedPalette), materials('palette').length, () => paletteLibrary(setRows));
  const selectedPaletteMetadata = (entry === 'detail' || activeTab === 'sets') && selectedPalette ? paletteMetadata(selectedPalette.id) : null;
  const mode = readMode(query.mode);
  const directSeeds = first(query.seeds) ?? '';
  const search = new URLSearchParams(Object.entries(query).flatMap(([key, value]) => first(value) == null ? [] : [[key, first(value)!]]));
  const initialFilters = readColorWorkbenchQuery(search.toString());
  let proposed: Envelope<ProposeValue> | null = null;
  let selectedDetail: ColorDetailValue | null = null;
  let selectedSet = normalizeMaterialId('subtoken-set',first(query.set) ?? '');
  const browse = first(query.browse) === '1' && !selectedSet ? '1' : '';
  let assembled: Record<string, unknown> | null = null;
  let assemblyErrors: string[] = [];
  let studioHref = '/studio/assemble';

  if (selectedPalette?.seeds && (activeTab === 'sets' || activeTab === 'tokens')) {
    proposed = matchPaletteSets(selectedPalette.id);
    if (proposed?.ok) {
      const payload = proposed.value as ProposeValue;
      const candidates = payload.candidates.map(x => x.set);
      selectedSet = resolveColorSet(selectedSet, candidates, browse);
      if (selectedSet && candidates.includes(selectedSet)) {
        if (activeTab === 'tokens') {
          const detail = selectedColorDetail(selectedPalette.id, selectedSet, mode);
          if (detail.ok) selectedDetail = detail.value;
          else assemblyErrors = [...assemblyErrors, ...detail.errors.map(error => `${error.code}: ${error.message}`)];
        }
        const setMaterial = setRows.find(row => row.id === selectedSet);
        const contexts = preferredPaletteContexts(selectedPalette.relations, setMaterial ? [setMaterial] : [], setMaterial?.contexts ?? []);
        const purpose = purposeForContexts(contexts, PURPOSES);
        if (!purpose) assemblyErrors = ['등록된 서브토큰 맥락에 맞는 조립 목적이 없습니다.'];
        else {
          const typeFit = recommend({kind:'type-system',selected:[selectedPalette.id,selectedSet],context:purpose.context,fit:true});
          const type = typeFit.ok ? typeFit.value.ranked[0]?.id : undefined;
          const request: AssembleRequest = {purpose:purpose.id,palette:selectedPalette.id,subtokenSet:selectedSet,...(type ? {typeSystem:type} : {}),mode,candidates:1};
          const out = assembleDesign(request);
          if (out.ok) {
            const value = out.value.candidates[0]?.value;
            if (value) assembled = {tokens:value.tokens, manifest:value.manifest, quality:out.value.candidates[0]?.quality, selection:out.value.candidates[0]?.selection, request};
            else assemblyErrors = ['Core 조립 결과에서 실제 토큰을 찾지 못했습니다.'];
          } else assemblyErrors = out.errors.map(error => `${error.code}: ${error.message}`);
          studioHref = writeState({purpose:purpose.id,palette:shortId(selectedPalette.id),set:shortId(selectedSet),type:type ? shortId(type) : null,mode,step:'swap'});
        }
      }
    }
  }
  let customResult: ProposeValue | null = null;
  let customError: string | null = null;
  if (activeTab === 'custom' && directSeeds.trim()) {
    const {seeds, invalid, enough} = normalizeSeedInput(directSeeds);
    if (seeds.length > 6) customError = '색은 6개까지 넣을 수 있습니다.';
    else if (invalid.length) customError = `hex 색으로 읽을 수 없습니다: ${invalid.join(', ')}`;
    else if (!enough) customError = '색을 3개 이상 넣어 주세요.';
    else {
      const result = proposeSets(seeds);
      if (result.ok) customResult = result.value as ProposeValue;
      else customError = result.errors.map(x => x.message).join(' · ');
    }
  }
  const serializedProposed = proposed?.ok ? {
    ...proposed.value,
    candidates: proposed.value.candidates.map(candidate => ({...candidate, modes: {[mode]: {vars: candidate.modes[mode]?.vars ?? {}}}})),
    evaluations: proposed.value.evaluations.map(({id, reasons}) => ({id, reasons})),
  } : null;
  if (proposed && !proposed.ok) assemblyErrors = [...assemblyErrors,...proposed.errors.map(error => `${error.code}: ${error.message}`)];
  const selectedExists = !rawPalette || !!selectedPalette;
  return <PageShell eyebrow="Library · 색" title="색상 작업대" lead="팔레트와 호환 세트를 비교하고 선택한 조합만 조립하세요. 직접 입력한 색은 저장하지 않습니다.">
    <MaterialsNav current="color" />
    {!selectedExists ? <p role="alert">요청한 팔레트를 찾을 수 없습니다.</p> : null}
    <ColorWorkbench key={`${entry}:${JSON.stringify(query)}`} entry={entry} path={overridePath ?? (entry === 'custom' ? COLOR_PATHS.custom : entry === 'palettes' ? COLOR_PATHS.palettes : COLOR_PATHS.color)}
      palettes={palettes} paletteCount={paletteCount} sets={setRows} palette={selectedPalette ?? null} paletteMetadata={selectedPaletteMetadata?.ok ? selectedPaletteMetadata.value : null} activeTab={activeTab} mode={mode} selectedSet={selectedSet}
      initialFilters={initialFilters} browse={browse} proposals={serializedProposed} selectedDetail={selectedDetail} assembled={assembled} assemblyErrors={assemblyErrors} studioHref={studioHref}
      initialSeeds={directSeeds} customResult={customResult} customError={customError} />
  </PageShell>;
}
