import {DETAIL_TABS} from './detail-model.mjs';

// Existing purpose URLs open the editor. Explicit tabs are presentation state,
// never part of the normalized Core component request.
export function purposeDetailTabs(family) {
  const axes = [...Object.keys(family.variants ?? {}), ...Object.keys(family.props ?? {})];
  return DETAIL_TABS.filter(({id}) => ['overview','variants','playground','code','accessibility','composition'].includes(id)
    || id === 'states' && (Boolean(family.states?.length) || axes.includes('state'))
    || id === 'sizes' && axes.some(axis => axis === 'size' || axis === 'density'));
}
export function purposeDetailTab(value, family) {
  return purposeDetailTabs(family).some(tab => tab.id === value) ? value : 'playground';
}
export function purposeTabHref(href, tab) {
  const [path, query = ''] = href.split('?');
  const params = new URLSearchParams(query);
  if (tab === 'playground') params.delete('tab'); else params.set('tab', tab);
  return path + (params.size ? '?' + params.toString() : '');
}
export function purposeSpecimens(family, tab) {
  const groups = [];
  for (const [source, entries] of [['variant', family.variants ?? {}], ['props', family.props ?? {}]]) {
    for (const [axis, values] of Object.entries(entries)) {
      const relevant = tab === 'states' ? axis === 'state' : tab === 'sizes' ? axis === 'size' || axis === 'density' : axis !== 'state' && axis !== 'size' && axis !== 'density';
      if (relevant && values.length) groups.push({source, axis, values});
    }
  }
  return groups;
}
