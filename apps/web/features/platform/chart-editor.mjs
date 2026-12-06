/** @param {string} raw @returns {Record<string, unknown> | null} */
function readObject(raw) {
  try {
    const value = raw.trim() ? JSON.parse(raw) : {};
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch { return null; }
}
/** Mirror Core's top-level example/override merge for display only.
 * @param {string} overrides @param {string} sample @returns {Record<string, unknown> | null}
 */
export function chartEditorValues(overrides, sample) {
  const entered = readObject(overrides);
  if (!entered) return null;
  return {...(readObject(sample) ?? {}), ...entered};
}
/** Editing one field preserves only explicit overrides, not the displayed defaults.
 * @param {string} overrides @param {string} key @param {unknown} value @returns {string | null}
 */
export function patchChartEditorValue(overrides, key, value) {
  const entered = readObject(overrides);
  return entered ? JSON.stringify({...entered, [key]: value}, null, 2) : null;
}
