/** The device is presentation-only; Core requestOf does not include it. */
export function studioDeviceOf(query) {
  return new URLSearchParams(query).get('device') === '390' ? 390 : 1280;
}

/** Preserve every other query field (including repeated/structured fields). */
export function studioHrefWithDevice(href, device) {
  const url = new URL(href, 'http://studio.local');
  if (device === 390) url.searchParams.set('device', '390');
  else url.searchParams.delete('device');
  return url.pathname + url.search + url.hash;
}

/** Viewport changes must not invalidate exact Core option verdicts. */
export function studioOptionQuery(query) {
  const params = new URLSearchParams(query);
  params.delete('device');
  return params.toString();
}
