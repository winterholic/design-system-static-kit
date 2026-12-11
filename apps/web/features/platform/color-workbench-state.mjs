export const PALETTE_PAGE_SIZE = 24;

export function filterPalettesBySaturation(rows, saturation = '') {
  return saturation ? rows.filter(row => row.saturation === saturation) : rows;
}

export function visiblePalettePage(rows, page = 1) {
  const pages = Math.max(1, Math.ceil(rows.length / PALETTE_PAGE_SIZE));
  const current = Math.min(Math.max(1, Number(page) || 1), pages);
  return rows.slice((current - 1) * PALETTE_PAGE_SIZE, current * PALETTE_PAGE_SIZE);
}

const ENTRY_TAB = {color: 'tokens', palettes: 'library', custom: 'custom', detail: 'sets'};

export function readColorWorkbenchTab(entry, value) {
  return Object.values(ENTRY_TAB).includes(value) ? value : ENTRY_TAB[entry] ?? 'library';
}

const COLOR_PARAMS = ['palette', 'set', 'mode', 'tab', 'q', 'group', 'tone', 'saturation', 'context', 'page', 'seeds', 'browse', 'compare'];
export function readColorWorkbenchQuery(search = '') {
  const params = new URLSearchParams(String(search).replace(/^\?/, ''));
  return {...Object.fromEntries(['q','group','tone','saturation','context','page'].map(key => [key, params.get(key) ?? (key === 'page' ? '1' : '')])), ...(params.has('compare') ? {compare:params.get('compare') ?? ''} : {})};
}
export function colorWorkbenchHref(path, state = {}) {
  const params = new URLSearchParams();
  for (const key of COLOR_PARAMS) if (state[key] != null && state[key] !== '') params.set(key, String(state[key]));
  const query = params.toString();
  return `${path}${query ? `?${query}` : ''}`;
}

export function normalizeSeedInput(raw) {
  const values = String(raw ?? '').trim().split(/[\s,]+/).filter(Boolean).slice(0, 7)
    .map(value => (value.startsWith('#') ? value : `#${value}`).toUpperCase());
  const valid = /^#[0-9A-F]{6}$/;
  const invalid = values.filter(value => !valid.test(value));
  return {seeds: values, invalid, enough: values.length >= 3};
}

export function normalizeMaterialId(kind, value) {
  if (!value) return '';
  const prefix = `${kind}:`;
  return String(value).startsWith(prefix) ? String(value) : `${prefix}${value}`;
}

export function preferredPaletteContexts(relations = [], subtokenSets = [], fallback = []) {
  const contextsById = new Map(subtokenSets.map(set => [set.id, set.contexts ?? []]));
  const preferred = [...new Set(relations.filter(relation => relation.type === 'prefers').flatMap(relation => contextsById.get(relation.to) ?? []))];
  return preferred.length ? preferred : [...fallback];
}

/** Resolve a set's registered contexts to the first matching assembly purpose, preserving registry context order.
 * @param {readonly string[]} contexts
 * @param {readonly {id: string, context: string}[]} purposes
 */
export function purposeForContexts(contexts = [], purposes = []) {
  for (const context of contexts) {
    const purpose = purposes.find(item => item.context === context);
    if (purpose) return purpose;
  }
  return purposes[0] ?? null;
}

export function designTokenName(cssVariable) {
  return cssVariable.replace(/^--kit-/, '');
}

/** New library navigation is browse-only until a set is explicitly chosen. Old URLs retain default selection.
 * @param {string} requested
 * @param {string[]} candidates
 * @param {string} browse
 */
export function resolveColorSet(requested = '', candidates = [], browse = '') {
  return requested || (browse === '1' ? '' : candidates[0] ?? '');
}

const COMPARISON_ROLES = [['canvas','배경'],['surface','표면'],['text','본문'],['action','주요 동작'],['accent','강조'],['border','경계']];
/** Only real Core role values; do not synthesize missing colors.
 * @param {Record<string,string>} vars
 */
export function colorRoleSwatches(vars = {}) {
  return COMPARISON_ROLES.flatMap(([role,label])=>{
    const key = '--kit-' + role;
    const value = vars[key];
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? [{key,label,value}] : [];
  });
}

/** Explicit comparison is a projection of compatible Core candidates only.
 * @param {string} raw
 * @param {readonly string[]} candidates full Core set IDs
 */
export function readSetComparison(raw = '', candidates = []) {
  const allowed = new Set(candidates.map(id => id.replace(/^subtoken-set:/, '')));
  return [...new Set(String(raw).split(',').slice(0, 8).map(id => id.trim().replace(/^subtoken-set:/, '')).filter(id => allowed.has(id)))].slice(0, 2);
}
