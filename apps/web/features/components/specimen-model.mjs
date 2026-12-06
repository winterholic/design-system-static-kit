import {visibleSlice} from './detail-model.mjs';

export function specimenGeometry(id, group = '') {
  const key = String(id) + ' ' + String(group);
  if (/chart|table|layout|navigation|workflow|toolbar|sidebar|dashboard|list|tree|kanban|grid/i.test(key)) return 'wide';
  if (/mobile|bottom-sheet|action-sheet/i.test(key)) return 'mobile';
  if (/button|badge|chip|avatar|icon|divider|counter|switch|checkbox|radio/i.test(key)) return 'compact';
  if (/input|select|search|calendar|date|slider|rating/i.test(key)) return 'control';
  return 'card';
}
export function specimenPage(rows, page, geometry) {
  return visibleSlice(rows, page, geometry === 'wide' || geometry === 'mobile' ? 2 : 4);
}

export function legacySpecimenGroups(view, tab) {
  const groups = view.variantGroups ?? [];
  const accepts = axis => tab === 'states' ? /^state$/i.test(axis) : tab === 'sizes' ? /size|density/i.test(axis) : !/size|density|state/i.test(axis);
  const selected = groups.filter(group => accepts(group.name)).map(group => ({axis: group.name, values: group.values, source: 'axis'}));
  if (tab === 'variants' && !selected.length && view.variants?.length) return [{axis: 'variant', values: view.variants.map(row => row.id), source: 'path'}];
  return selected;
}
