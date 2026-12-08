/** Chart catalog links contain only a registered preset identifier.
 * Keep this leaf module independent of the general Studio request builder and
 * scenario contents; parity with writeState is asserted in unit tests.
 */
export function studioForChartPreset(id) {
  if (typeof id !== 'string' || !/^chart-preset:[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return '/studio/assemble';
  const query = new URLSearchParams({purpose:'work-dashboard',layout:'dashboard-grid',chart:id.slice('chart-preset:'.length),step:'content'});
  return '/studio/assemble?'+query.toString();
}
