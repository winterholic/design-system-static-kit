# Components first-chunk CLS candidate evidence

- Candidate branch: `candidate/components-cls-20261130`
- Measured product/API SHA: `6cb1eedbaa9c39f9997fd0c50c3827ee40f8f4b1`
- Focused GitHub Actions run: [46349358823](https://github.com/winterholic/design-system-static-kit/actions/runs/46349358823)
- Runner: GitHub Actions Linux x64 (`GitHub Actions 1000007644`)
- Node: `v22.23.5`; Chromium: `156.0.8078.4`
- API version response reported the exact measured product SHA and build ID `components-cls-46349358823-1`.

## RED → GREEN

The baseline RED used the existing `PerformanceObserver` layout-shift probe, including `hadRecentInput=false` and source rectangles. At 1280×800, all three pinned baseline runs measured CLS `0.138140625`; the footer left the viewport (`footerMoved=true`) and the result-count rectangle changed from x=1079.546875, width=88.453125 to x=1094.828125, width=73.171875.

The exact candidate uses the same probe and directly compares the pending and settled result-count rectangles. At 1280×800, all three runs measured CLS `0`; at 390×844, all three runs also measured CLS `0`. The count rectangle remained exactly stable at each viewport, `footerMoved=false`, and each settled first page contained 24 rows. Both preview iframe and dynamic-preview counts were zero; compile and assembly counters were all zero.

The pending catalog grid now starts its rows at the top while retaining its viewport minimum height. This prevents the empty first-page grid row from stretching vertically and moving the count when the first chunk arrives. The count area also reserves its settled width. The source cause and regression are recorded by the RED/green geometry in the run artifact.

## Behavior and static checks

The Components focused Playwright suite passed 12 tests at 390px and 1280px, including first-chunk/footer/count geometry, initial 24-row cap, category selection, search, empty results, failed chunk retry, page navigation and URL/back restoration, static previews, no iframe, and no dynamic compilation. `test:boundary`, `test:unit`, `typecheck`, and the candidate production build passed in the same focused Linux job.

Run `46349358823` uploaded artifact `15345812545` (`components-cls-linux-46349358823`, 9,021,486 bytes). The uploaded artifact SHA256 is `862b49fe0ad079e954798b34c5c90b4ab80137ac4d6ca444908e3cd8267a5615`. It contains screenshots, per-run Chromium traces, the existing-probe JSON, E2E JSON, API identity, RED measurements, file checksums, and `components-cls-results.zip`. The inner result ZIP checksum is `74c42ecb843fe82e2a10bb0f7d2abf49d069f9c7da16b2d0a9c9898b0437c16f`.

The outer artifact ZIP was downloaded and its SHA256 matched the GitHub upload digest. The inner `components-cls-results.zip.sha256` verification returned `OK`. The full artifact ZIP is shared with this task so the traces and both result archives remain available beyond the 30-day GitHub artifact retention window.

## Scope

Only Components list behavior, its shared catalog styling, direct regression coverage, focused CLS instrumentation/workflow, and this evidence note changed. `src/platform/families/form.mjs`, `site/v1/catalog.json`, and `docs/evidence/context/legacy-hashes.json` have no candidate diff. No Vercel deployment, standard CI run, or main push was performed. Main remains pending cross-review.
