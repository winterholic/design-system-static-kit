# Web product UX redesign — phase 1

2026-12-06. The product direction is an exhibition and reference for deterministic design materials, not a uniform product-card catalog. Keep Core, compiler output, public IDs, URLs and validation rules unchanged.

## Implemented in this package
- Components navigation: 17 existing categories, grouped into basic UI, data/content, screen composition and service patterns, plus all. Desktop side navigation; mobile grouped horizontal scrolling. Keyboard arrows/Home/End move focus without loading categories; Enter/Space activates.
- Component exhibition: compact controls, wide data/layout/workflow previews, dedicated chart and mobile geometries. Use actual static SVGs without cropping; show unavailable reasons compactly instead of giant empty placeholders. Identify material kind separately from its usage category.
- Preserve search semantics, static chunk size, family choices, URL/back behavior and chart Studio links. No new dynamic compiler calls or iframe in the listing.
- Add unit and browser regression coverage without changing existing verification thresholds.

## Remaining (not complete)
1. Unify legacy and purpose detail navigation and actual render contracts: overview, variants, states, sizes, playground, tokens, code, accessibility, composition. Hide irrelevant tabs.
2. Type-specific real specimen matrices and interactive examples (not fabricated samples), including chart and full-width data tables. Confirm exported output matches the selection.
3. Consolidate Materials color workbench and clarify typography catalog/specimen/compare navigation.
4. Separate Explore browse/compare intent and unify Studio entry paths without breaking legacy URLs.
5. Home and overall visual coherence, real browser walkthrough and performance regressions.

This package changes the component list, not all of the above. CI/browser validation is required; no actual user acceptance or measured speedup is claimed.

## Phase 2 — purpose detail tabs (2026-12-06)

- Adopt the existing detail tab vocabulary for purpose families. Keep legacy direct links opening Playground, preserve normalized selection in tab URLs and browser history. Overview, Variants, States, Sizes, Code, Accessibility and Composition now mount only when requested; unsupported size/state tabs are hidden. Tokens remain unadvertised until a real selected token export contract is available.
- Move full visual-family comparison and HTML/code downloads out of the initial editor. Compare registered variant/state/size values through exact Core verdicts and real render endpoints; keep rejected values and reasons visible. Playground and Composition retain verified Studio handoff. No new renderer or bypass.
- Add tab unit tests and browser test, migrate the existing W6-b exact byte comparison to explicit tabs. CI remains required. Further refinement: bounded specimen paging, type-specific geometry, selected token export and legacy detail interaction alignment.

## Phase 3 — real specimen comparison (2026-12-06)

- Legacy detail Variants/States/Sizes now show bounded live Core comparisons (2 wide/mobile or 4 other specimens per page) on a selected registered axis; other axis values and content stay fixed. Valid choices can open Playground; diagnostics remain authoritative. Density is reachable under Sizes. Abort superseded preview fetches and request broad availability only in Playground.
- Purpose family comparisons use the same geometry classification and offer links preserving each compared selection. Existing complete visual-family list remains lazy SVG; per-axis purpose paging and chart-specific multi-data examples are still follow-up work. No fabricated render, compiler change or validation relaxation.
- Add unit and browser coverage; run results pending. Previous Web runs were superseded, so no full green CI claim.

## Phase 4 — color and typography workspaces (2026-12-06)

- Materials has one color workbench entry rather than separate top-level palette/token destinations, and one typography entry. Keep legacy routes and their default behavior.
- Color set comparison places the selected actual Core assembly above the 25-set inventory, exposes the next token/Studio actions only on successful assembly, and moves detailed palette metadata below the comparison. Selection summary includes palette, set and mode. No changes to palette matching, role tokens or export bytes.
- Typography provides explicit catalog/specimen/compare URL workspaces. New specimen links mount only the specimen; compare mounts only the comparison; catalog uses a lightweight selection summary. Existing URLs without view that carry system/with retain combined legacy behavior for compatibility. Catalog filtering retains comparison/system/webfont state.
- Unit and browser regression coverage added; CI pending. Remaining: user visual walkthrough and more detailed type-specific specimen design, token-layer lazy mounting, custom color handoff expansion.

## Phase 5 — Explore browse intents (2026-12-06)

- Default gallery shows the 24-item complete-design catalog without unrelated case/featured sections. Explicit page-type and style workspaces group all curated records with counts and real static representative previews; opening a group filters the same catalog, retaining URL/pagination. Platform assembly examples and same-template curated variants have their own case workspace.
- Connect the existing 17-axis material comparison through shared navigation; group its primary controls and fixed material conditions without changing request, verdict, chart sample or Studio contracts. Keep original detail URLs and default filter routes.
- Add unit/browser coverage and migrate the existing platform-case handoff test to its new workspace. No performance improvement claimed before production measurement; comparison option probing and comparison visual refinement remain follow-up.

## Phase 6 — Studio workflow (2026-12-06)

- Start screen groups new assembly and existing document/template editing by user intent; version-specific document starts and Design Profile sit under advanced options. Saved-document toolbar can open new assembly; assembly can return to document editor. No implicit migration or overwrite of saved documents, share hashes, or incompatible Blueprint contracts.
- Direction step offers direct material editing while retaining recommended candidate comparison. Swap groups all existing controls into color/type, page structure, surface/state, geometry and additional materials; preview precedes the long settings inventory on narrow screens and remains beside settings on desktop. Add jump links and preserve existing control IDs, option validation and exact request URLs.
- Content form remounts when applied URL content changes; output explanation clarifies runnable HTML versus Blueprint. No change to Core compiler, render bytes, existing step IDs or export behavior. Add browser coverage. Actual browser verification and deeper assembly-to-document compatibility remain pending.

## Phase 7 — Home and common shell (2026-12-06)

- Home introduces real registered palette seeds, typography roles and category inventory counts without rendering or inventing additional assembled pages; connect each to focused Materials/Components routes. Preserve curated Core SVG previews and direct Studio/Explore paths. Refine the mobile layout and explain document editing versus new assembly.
- Common header displays current section on mobile, bounds expanded menu height and disables eager navigation prefetch; narrow page shells use smaller title-area spacing. Keep keyboard/focus/route semantics. Fix 14px Studio advanced heading (layout audit requires 16px) and recover narrow set fieldset width.
- Prior Web run 47638476897: 413 passed, 10 failed, 1 skipped, plus layout failure for the 14px advanced heading. Known failing families: Explore URL timing and old featured entry, chart comparison option/result availability, Studio narrow selected label, purpose icon handoff diagnostic, old typography comparison entry. Reconcile intentional route changes separately from product failures; do not lower checks. Full validation and remaining fixes belong to phase 8. No current browser/CI success claim.

## Phase 8 — integrated audit, correction batch 1 (2026-12-06)

- Observed reference run 47638476897: 413 passed / 10 failed / 1 skipped; Layout Quality rejected the 14px advanced heading. Phase 7 follow-up 45118d02 updated workspace navigation tests and narrow control CSS. Its Web/Verify jobs were queued at audit start; no newer passing run was available.
- Root cause of chart comparison failure: chart-preset is not a member of PLATFORM_KINDS; it belongs to the public ADR 0011 materials catalog. The shared web materials()/material() functions queried the platform registry unconditionally, discarding a rejected result into an empty list. Dispatch the chart kind explicitly to listMaterials/getMaterial, keeping all other kinds on existing services. This also restores Studio chart options and examples, and Home chart count. No catalog migration, change to rendering, or compatibility bypass. Add unit coverage against the actual exported service and existing common-sample requests.
- Existing icon button test expected P_PAGE_SLOT, but the checked-in baseline now explicitly approves button.icon for work-dashboard. Verify the actual accepted handoff's component request and output bytes, and retain negative P_PAGE_SLOT coverage with button.fab (the recorded rejected baseline). Preserve negative forbidden KPI coverage.
- Remaining validation: run full Web and Verify, recheck 320px layout, browser regression evidence, Studio option matrix, and repeat the before/after production benchmark. Do not label the project verified until CI and measurements are collected; no actual browser run is available in the current connector-only session.

### Phase 8 — correction batch 2

- Completed Web 47643033412: boundary 9/9, unit 236/236, general Chromium 425 passed / 1 failed / 1 skipped, Studio matrix 30 passed; layout 3 passed / 2 failed (the same Home label at 320px). Chart and icon handoff failures no longer present. Fix Home entry width and wording. Explore compare navigation gets a visible loading route and waits for actual destination and two results; this is not a latency reduction claim.
- Verify 47643033429: generated and both static-browser jobs passed; material coverage byte check and Core tests failed (1559 passed / 11 failed, 2 skipped or other non-pass outcomes). Coverage drift specifically arises from obsolete source-token checks after deferred Studio validation: 83 requirements and 294 materials were downgraded by missing string markers, not by demonstrated render regressions. Update source proofs to include actual deferred controls, API request/validation and page-pattern conversion. Preserve real Core probes. Committed manifest must be regenerated and compared, not hand-edited. Remaining Core failures involve stale chart evidence, shape/diagnostic contracts, unreachable 2.7.0 extension, two placement/fixture assertions, and stale style context tables; resolve separately without silently enabling a catalog version.
- Add reproducible Explore comparison entry/axis-switch scenario to the existing interaction benchmark and a manual production measurement workflow (three runs at 390/1280, actual counters, no elevated rate limit). Performance is still unmeasured at this revision.

### Phase 8 — correction batch 3 (2026-12-07)

- Web run 47650166191: layout passed; 425 general tests passed, one failed (immediate count during loading), one skipped; 30 Studio matrix tests passed. Await actual controls rather than counting the loading route. Verify 47650166144 still reported 11 Core failures.
- Coverage generator output differs only by two source-proof file lists. Apply exact CI diff; reconstructed Git blob e5a5651414b5b16b7f16f399e11673de5fe72e75 matches CI's generated blob prefix. No material grade change. Recover exact chart evidence from CI assertion expected output (old actual reconstruction verified byte-for-byte against committed file); style chart table uses seven exact generated rows emitted in failure log. Regenerate inventory table algorithmically from CI manifest and registered classifications. CI now regenerates all dependent evidence and uploads it while retaining byte-drift gate.
- Restore legacy chart diagnostics for non-finite scatter/OHLC, invalid candle ordering, negative stacked-bar/donut values and funnel data fit; preserve shape checks before semantic rules. Isolate pie total fixture from shape error. Verify explicit 2.7 opt-in via actual version gate rather than extending the frozen public version list. Raw chart requires caption at request boundary (already required by Blueprint). Fix valid fixture. Mobile coverage test accepts promoted verified rows only with Studio evidence. Implicit body placement failure remains under investigation; report actual error rather than weakening it.
- Frontend performance comparison run 47650166213 succeeded, same runner baseline 73b45c5 vs 6ae7f75. 390px device switch median 125→59ms; pricing entry 256→158ms; palette search 26→23ms. Cold Explore entry 15934→15638ms and axis change 8421→8200ms (first sample); warm navigation is far faster, cold path remains unresolved. These are Chromium local-production measurements, not real-phone latency. Further optimization must target first-entry costs, not just loading UI.
