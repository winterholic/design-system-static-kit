/** Return Core's exact reason only when the result is solely a page-pattern refusal. */
export function w5ExploreLayoutRefusal(result) {
  if (result.ok || result.errors?.length !== 1 || result.errors[0].code !== 'P_PAGE_PATTERN') return null;
  return result.errors[0].message;
}
