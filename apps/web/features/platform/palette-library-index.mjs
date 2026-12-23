import {preferredPaletteContexts} from './color-workbench-state.mjs';

/** One shared projection for build-time and live fallback; no user data. */
export function projectPaletteLibrary(rows, sets, getDetail, getMetadata) {
  let complete = rows.length > 0 && sets.length > 0;
  const palettes = rows.flatMap(row => {
    const detail = getDetail(row.id);
    if (!detail) { complete = false; return []; }
    const metadata = getMetadata(detail.id);
    if (!metadata?.ok) complete = false;
    return [{
      id: detail.id, kind: detail.kind, label: detail.label, tags: detail.tags,
      contexts: preferredPaletteContexts(detail.relations, sets, detail.contexts),
      tone: detail.tone, saturation: metadata?.ok ? metadata.value.saturation.class : undefined,
      seeds: detail.seeds, source: detail.source,
    }];
  });
  return {complete, palettes};
}

/** Reject stale/incomplete files; retain the live Core as the fallback authority. */
export function verifiedPaletteIndex(index, {engineVersion, catalogVersion, paletteIds, setIds}) {
  if (index?.schemaVersion !== 'palette-library/1' || index.engineVersion !== engineVersion || index.catalogVersion !== catalogVersion ||
      !Array.isArray(index.palettes) || !Array.isArray(index.setIds) ||
      index.palettes.length !== paletteIds.length || index.setIds.length !== setIds.length ||
      !paletteIds.every((id, i) => index.palettes[i]?.id === id) ||
      !setIds.every((id, i) => index.setIds[i] === id)) return null;
  return index.palettes;
}

/** Inventory is only rendered by the library or a selected palette's set
 * workspace. Keep count accurate without serializing unused catalog records. */
export function paletteInventoryPayload(tab, hasPalette, count, load) {
  if(tab!=='library' && !(tab==='sets'&&hasPalette))return {palettes:[],paletteCount:count};
  const palettes=load().map(({id,kind,label,tags,contexts,tone,saturation,seeds})=>({id,kind,label,tags,contexts,tone,saturation,seeds}));
  return {palettes,paletteCount:count};
}
