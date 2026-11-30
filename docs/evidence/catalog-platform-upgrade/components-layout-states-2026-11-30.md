# Components settled layout state verification — 2026-11-30

## Scope

This candidate keeps the first-page viewport reservation only while the unfiltered Components first page is pending. Settled empty, error, and small-result states release it. Fetch errors also clear the stale result total and pagination. The candidate is based on `origin/main` `1d33202445e1d5ed3247b9b2da67be3f67334367`.

## Red/green evidence

The successful focused Linux run is [Actions run 46358137716](https://github.com/winterholic/design-system-static-kit/actions/runs/46358137716), artifact ID `15349157321`.

| Runtime | SHA | Result |
| --- | --- | --- |
| Candidate GREEN | `013f2fb0c17513b0f4f03af87d008a2bc28dd013` | `/api/version` reported the exact SHA; Node `v22.23.5`, Chromium `156.0.8078.4`, GitHub Actions Linux x64 runner `1000007659` |
| Injected RED | `25fef31a1d78aa13ca4e5f490618d1f798d2a876` | Exact candidate source with only the reservation predicate reverted to `rows.length === 0`; `/api/version` reported the exact temporary commit |

The RED state captures show that a settled direct empty search and forced chunk error still had `data-first-page-pending="true"`, an 844px section reservation at 390×844, and an 800px reservation at 1280×800. Their footer tops remained at 1215px and 1128px respectively. The regression failed on the empty-search reservation assertion as intended.

The GREEN state captures show those settled states had no reservation and `min-height: 0px`. Empty search reported `0개 재료`, the forced error reported `0개 재료` with an alert and no pager, and direct `q=logo` reported one result with one card. The tab-click failure also cleared count and pager, and retry settled at 14 of 14 cards at both viewports.

## Measurements

The existing `PerformanceObserver` layout-shift instrumentation was reused. Direct URL entries and tab-click interactions are recorded separately, including `hadRecentInput` and source rectangles.

| Viewport/state | CLS without recent input | Settled layout |
| --- | ---: | --- |
| 390×844, first page | `0` × 3 runs | 24 rows; pending/settled count rect unchanged at x=278, y=579.16, 96×22.39px; footer y=1215→11885px |
| 1280×800, first page | `0` × 3 runs | 24 rows; pending/settled count rect unchanged at x=1072, y=453.58, 96×22.39px; footer y=1128→4214px |
| 390×844, empty search | `0.041972` | no reservation; footer y=902px |
| 1280×800, empty search | `0.006403` | no reservation; footer y=751px |
| 390×844, forced chunk error | `0.008525` | no reservation; alert visible; footer y=739px |
| 1280×800, forced chunk error | `0` | no reservation; alert visible; footer y=691px |
| 390×844, one-result search | `0.090048` | no reservation; one result; footer y=1137px |
| 1280×800, one-result search | `0.032339` | no reservation; one result; footer y=995px |

Every direct settled state stayed at or below `0.1`. Tab-click error/retry shifts were tagged `hadRecentInput=true` and kept separate from direct URL CLS. The final retry assertion checks `aria-busy=false`, a settled count, and equality between the total and rendered card count.

The first-page measure also recorded 24 rows, zero iframe, zero dynamic previews, zero compile/assembly counters, and a stable 96px count width in all six runs. Focused Playwright completed `15 passed`; this includes the catalog URL, search, page, tab, retry, and viewport regressions.

## Source and archive identity

- Measured product SHA: `013f2fb0c17513b0f4f03af87d008a2bc28dd013`
- Measurement CI SHA: `78b193a0dd9372fcdce62f86572d8a7f955bd3f0`
- Candidate remote SHA at measurement: `013f2fb0c17513b0f4f03af87d008a2bc28dd013`
- Latest main at measurement: `1d33202445e1d5ed3247b9b2da67be3f67334367`
- CI-only overlay paths: `.github/workflows/web.yml`, `scripts/perf/components-cls.mjs`, `vercel.json`
- Results ZIP SHA-256: `059c365253f04c15a9497fe531a18ec840b4ffcd843fa50cbe6c5c4371a0c927`
- Uploaded Actions artifact digest: `sha256:3900baaaf5f56136ffec421a40e2d27f1cae69300cd16a338d7c42b30509429f`

The archive contains RED and GREEN raw state JSON, exact API identities, Playwright output, six screenshots, six Chromium traces, results, and the ZIP checksum. The standard `web` and `Layout Quality` jobs were skipped; only the focused isolated Linux job ran. The candidate's `web.yml`, `vercel.json`, protected paths, and TRA-03 documentation were not changed.

No production deployment was requested or run. GitHub showed a successful Vercel status on the pushed candidate branch; the available tools did not provide a way to cancel that automatically created preview.
