/** @param {unknown} value @returns {value is Record<string, unknown>} */
export function isJsonObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
