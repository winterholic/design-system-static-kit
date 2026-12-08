# Frontend performance pass 1 (2026-12-06)

Scope: warm catalog navigation and repeated Studio recommendation work. The original Core verdicts, request shape, URLs, preview/export bytes and validation rules remain unchanged.

- Cache successful deterministic registered catalog reads with a bounded process-local LRU (1024 entries, 24 MiB estimated values). Cache identity includes method and complete arguments; errors are retried. Custom seeds and page content are excluded.
- Cache the narrow palette list projection by immutable catalog list identity. Incomplete loads are retried.
- Skip no-op repair probes for unset choices.
- Regression tests cover exact cache reuse, argument/method separation, error retry and eviction.

Existing `scripts/perf/measure.mjs` and browser performance tests should be used against the production build for before/after cold and warm measurements. No performance numbers are claimed before measurement. The next priority is generalized, viewport-prioritized option checks with explicit pending state, exact Core parity and browser regressions; this pass deliberately does not change synchronous selection semantics.

## Client follow-up

- Color mode changes use Next client navigation instead of a full document reload. Keep the current URL state and scroll position.
- Token export serialization runs only on explicit copy/download; token grouping and display are memoized and skipped outside the token tab.
- Studio option checks abort obsolete HTTP requests on scope changes/unmount. This does not imply cancellation of a synchronous Core computation already executing on the server.
- The existing browser tests remain in place; no performance measurement or test completion is claimed yet.

## On-demand option checks (pass 2)

- Studio SwapStep no longer synchronously assembles candidate options for set, type, family, style, layout, component, surface, motion, background, media, state, shell, width, or density in non-ERP contexts. The full selected request still assembles normally. The API accepts every valid Studio swap purpose, preserves structural prohibitions, and uses the same Core probe. Unchecked options remain disabled and are labeled as pending rather than rejected.
- Non-palette option lists use sequential batches of at most 12 on open. A scope change stops issuing further batches and aborts outstanding HTTP requests. Browser tests explicitly wait for verdict completion before comparing exact Core parity. ERP palette visibility queue remains unchanged; the non-ERP palette path is deliberately preserved pending its own viewport parity work.
- Performance and CI results remain unmeasured in this editing environment. No verification thresholds are relaxed.

## Build-time palette index (pass 3)

- The existing web sync step generates a compact palette-library index directly from Core, using the same projection as the live fallback. Production reads validate engine/catalog versions and registry identity/order before using it; incomplete files fall back to live Core. The build fails if the generated projection is incomplete. No user content is included. File tracing includes the artifact for materials routes.
- TypeCompare scenario, viewport and selection links do not prefetch speculative dynamic Core comparisons. The chosen comparison still uses the same request and validation.
- Added parity and invalid-index tests. The preceding Web run 47628307431 reported 209 passing, two existing purpose-handoff failures (Pricing device and button.close cached/live parity); browser execution remains blocked until those are resolved. No measured speedup is claimed.

## CI diagnosis and SVG reuse (pass 4)

- Corrected the concurrent Pricing availability test's HTTP query to carry the same 390px device as its live Core comparator. No assertion was removed.
- Removed the families module's import through its own platform barrel, which caused a top-level initialization cycle in the purpose audit's import order.
- Memoize the dynamic SVG serialization under the existing full request/candidate/viewport ETag, using a 128-entry, 16 MiB bounded process-local cache. Still validate Core assembly first, preserve bytes and private HTTP caching.
- Downloaded verified material-coverage artifact 15979285482 from run 47628307433: it contains 125 generated handoff records, 102 allowed (previous committed data 49). The full generated coverage and handoff files are not yet committed here; the exact drift check and live parity test remain mandatory. Regenerate using `npm run coverage:materials` and `npm run build`, review and commit the generated outputs. No new end-to-end pass is claimed.

## All-context palette viewport checks (pass 5)

- Extend the existing viewport queue to every Studio palette dropdown, not just ERP. The current selection is assembled on page entry; mutable choices are checked only on demand. Remove the SwapStep recommendation sweeps and candidate request construction whose results were immediately replaced by pending verdicts. Structural layout prohibitions remain immutable.
- Expose pending, transport-failed, and Core-checked states separately. Existing full parity tests now deliberately scroll every palette into view; ordinary tests only wait for the target choice. No parity assertion is removed.
- The previous generated coverage ZIP contains the 3.6 MB coverage JSON and 92 KB handoff baseline. It is not a source commit; the current connector cannot transfer those complete generated files directly from the execution container. Do not reconstruct or hand-edit generated bytes. Local GitHub DNS access is unavailable. The generated-file drift gate remains enabled.

## Purpose component verdict reuse (pass 6)

- Split exact component compatibility verdicts from complete rendered envelopes. Variant, property and type probes now retain compact successes and deterministic rejects in a bounded 2 MiB / 2048-entry cache rather than displacing full preview documents. The selected component is assembled first; visual comparison still retains actual render output. Request keys include full material/content state and engine/catalog versions. Service-missing/internal-error results are not intentionally cached.
- Disable speculative Next prefetch for purpose detail chips, retaining navigation and rejection semantics. Added independent cache reuse and eviction tests. Cold type choice evaluation remains synchronous; deferring it requires a separate interaction and parity change. No runtime timing claimed.

## Deferred component type selection and client boundary (pass 7)

- Purpose detail no longer probes every type system in its initial server render. The dropdown checks visible rows through the exact component Core request and compact verdict cache, in batches of at most twelve. Pending and failed checks cannot be selected. Keyed normalized CQ scope and request cancellation isolate old responses. The API validates registered type IDs and preserves all other component fields.
- Extract the pure content form patch helper from component-view-state so QueryControls has no dependency on purpose-handoff or assemble-state. Keep the previous export for callers. This reduces the client dependency graph, not a measured bundle-size claim.
- Added Core parity and malformed batch tests and updated W6-b selection waits. No generated files or parity gates changed; actual browser performance and CI remain unverified.

## Presentation-only Studio update (pass 8)

- Swap preview device toggles now use Next's native history integration without requesting another RSC page. Desktop and mobile share one server-approved assembly request; only the chosen preview mounts. Current-device links in the step bar, mode, repair and next-step paths preserve the live URL value. Reload and back navigation retain the device.
- Exclude only the presentation-only `device` query field from Core option-verdict scope, so viewport changes do not discard already-verified choices. Actual assembly width, mode, materials and content remain part of the scope.
- Added request-equivalence unit and no-RSC/navigation browser regression tests. Material changes still use normal server navigation deliberately; partial update of the Core-dependent assembly itself is not implemented here. No measured latency or CI pass claimed.

## Interactive candidate promotion (pass 9)

- Core applies `include` after actual assembly, so interactive option-availability misses now retain the complete successful envelope in a separate 24-entry / 16 MiB bounded recent-candidate LRU. The selected exact request promotes that envelope to the active preview cache, avoiding another Core assembly when the same process still retains it. Ordinary probes, existing compact verdict hits, and pregenerated verdicts do not trigger speculative rendering. Separate processes and eviction fall back to regular assembly. No public caching or cross-request content substitution.
- Reject malformed purpose content at the option API, align two viewport-independent query assertions with the previous local-device change, and avoid caching transient INTERNAL/SERVICE_MISSING verdicts. Added exact promotion and eviction tests. The full cold/warm end-to-end timing remains unmeasured; no CI success claim.

## Browser list interaction (pass 10)

- Memoize the individual shared Select rows and keep click dispatch stable against the latest committed options. Hover/keyboard movement no longer needs to execute every unchanged row component; disabled states, existing ARIA ids, group labels, and viewport verdict observation remain intact. Full DOM option inventory stays available to keyboard and assistive tools.
- Precompute palette search strings/facets, filter only on the library tab, and replace quadratic token grouping array copies with local append. Existing filter semantics and 24-card pagination remain unchanged.
- Cache parsed static component catalog payloads per mounted catalog, up to 12 entries with 60-second expiry. Same-page family changes preserve pagination and no longer depend on freshly allocated counts objects. Ignore aborted responses even if a cached read resolved before cleanup. New cache unit tests cover eviction, expiry and failure/abort. No virtualization introduced; actual browser profiling is pending.

## Integrated audit and controlled measurement (2026-12-06)

- Main 78043df Web run 47632409649: boundary 9/9, unit 223/224. Only cached-vs-live purpose handoff failed (button.close); subsequent matrix failed because the unit failure skipped the build. The older failed/cancelled CI runs are not verified passes.
- Recovered all 11 generated files in a7791a3 from actual CI diffs, checking every old hunk context and each resulting Git blob hash against the CI index. Coverage and purpose baseline from 980dc4fd run 47628307433; gallery, previews and copied static families module from 78043df run 47632409661. Exact regeneration gates remain intact. Latest CI is still required.
- Add an isolated before/after benchmark: pre-optimization 73b45c5 vs current checkout, same runner/Node/Chromium, production builds, 3 fresh-browser samples per viewport/action. Measures real UI-ready latency, RSC/option requests, Core call counts and DOM size. The existing baseline JSON is historical, not an apples-to-apples comparison. Unsettled/failed samples are retained as errors; no unmeasured speedups or loosened tests. See Frontend performance comparison Actions artifact.


## Renderer profiling and preview request lifecycle (2026-12-07)

- Recovered the exact gallery generation diff from Verify run 47725461243 (job 146322742205). The committed output blob is `0695593a5dd44834a6f12d5dcf1a8fb70226f069`; the old blob and hunk context were checked before applying, and the resulting blob matches the CI diff index. No generated-output check was bypassed.
- Legacy component Playground text-only edits coalesce over 250 ms. Initial preview, material/route changes, and ordinary specimen requests are immediate. Abort obsolete preview, availability and export HTTP requests; memoize the draft selection so unrelated state updates do not restart export. An already-started synchronous server compile cannot be assumed cancelled by abort.
- A new preview must have the exact current render verdict before its iframe appears. Pending state reserves the frame height; this avoids displaying the previous selection during the request transition or collapsing the preview while pending. Core render identity, response checks, and Studio handoff gate remain intact.
- Compare production builds using Chromium CDP task/script/layout/style work, layout/style counts, and end-of-step heap/node/document snapshots. A reversible 650 ms each-way document scroll samples animation-frame intervals after the existing actions. Non-scrollable pages and unavailable/reset counters remain explicitly missing; the report handles scenarios absent from either comparison. Scroll timing is not INP, native touch latency, real-device FPS, nested-container performance, or a leak test.
- Regression unit coverage includes text-only vs material/route change delay semantics. CI/browser runtime and real iPhone validation remain pending at the time of this entry. Do not claim measured speedup from this pass until the new evidence has been checked.
- Next: inspect renderer/scroll evidence from the new benchmark; prioritize costly routes, SVG/iframe painting and React render churn. Recheck generated and Web CI before declaring the pass complete. Bundle/hydration profiling and repeated-navigation memory measurements remain separate work.


## Catalog and specimen rendering pass (2026-12-07)

- Verify run 47726977806 passed generated, coverage, and both static browser jobs. Core failed two tests (chart evidence references shifted by three lines; landing body-slot fixture used a family restricted to dashboard/data/listing/settings). Restore the two published chart test anchors without deleting any assertion, move the 2.7 bubble version checks into a separate test, and use the registered landing-compatible soft family for the body-slot fixture. No Core validation changes or weakened assertions.
- Performance run 47726929065 failed on three baseline mobile pricing scroll samples: frame p95 was about 16.7–16.8 ms but the navigation-level networkidle barrier timed out; current pricing samples settled. No complete before/after claim from that failed run. Replace navigation-level networkidle with actual request/finish/fail tracking, a 500 ms quiet period, and a bounded timeout with pending request details. Both pre- and post-action network settling are required; the failure gate remains intact. Frame intervals collected during the scroll remain independently reportable; the summary identifies how many samples also settled.
- Legacy component variant comparison now mounts each specimen only near the viewport (200 px root margin), reserves the preview height, and retains visited specimens until the bounded comparison page is replaced. Unsupported IntersectionObserver falls back to immediate mounting. Existing Core response/identity gate and maximum 2/4 previews unchanged. Browser regression covers entering the viewport and returning to the same iframe identity.
- Catalog cards are memoized by rows/category/active family, so editing an unsubmitted search field or updating status does not reconstruct the card tree. Initialize the bounded payload cache once per mount, rather than constructing a new unused cache on each render. Existing lazy/async SVG image loading and 24-card pagination are retained.
- Extend current-build evidence to chart-catalog draft input and button specimen scrolling (historical baseline predates the redesigned exhibition; absolute measurements only). No claim of real-device FPS, actual speedup, or successful new CI until measured.
- Remaining: verify the new CI results, profile actual SVG decode/paint and bundle/hydration costs, examine sustained scroll and memory retention. Do not add blanket content-visibility estimates to variable-height cards without scroll/layout evidence.


## SVG paint, purpose preview lifecycle and resource evidence (2026-12-07)

- Previous Verify generated job 146381333837 passed. Subsequent commits superseded the remaining Verify/Web jobs. Web job 146380425152 was cancelled during general tests; its always-running matrix step then failed because port 4310 was occupied. The matrix now uses port 4311 and is skipped on cancellation (still runs after ordinary test failure). This is CI isolation, not a waived product assertion.
- Single purpose-editor preview explicitly opts into retention after its first intersection (240 px margin). Its observer disconnects when first visited; the same exact request retains its sandboxed iframe and interactive state during reverse scrolling. A changed request remounts via its key; route unmount releases the frame. Other LiveThumb usages retain the prior eviction policy. Added mobile element identity round-trip coverage.
- Static catalog SVG boxes use explicit fixed-ratio dimensions, an out-of-flow image, and progressive content-visibility:auto. Only the image box is contained, not variable-height card text, links or grid rows. No estimated card heights or removal of existing lazy/async loading. Added mobile chart image-load and scroll-height stability tests. Paint benefit and browser compatibility remain to be measured.
- Entry evidence now includes same-origin script/CSS/SVG request counts and transferred/decoded resource sizes. Unavailable timing sizes remain missing; these observations are not full build size, isolated hydration cost or isolated SVG paint duration.
- Current-only chart-catalog scenario performs three real category round trips in the same browser context; collect CDP heap, DOM document/node and listener counters after forced GC at matched route checkpoints. This measures retained renderer state, not peak memory, process RSS or a proof of leaks.
- All changes preserve Core output, validation, sandbox and catalog selection contracts. New CI results are required before claiming speedups or passing browser regressions. Next: review measured route costs, examine bundle dependency/React hydration hot spots and actual device scrolling, fix any new failures before setting a performance regression budget.


## Incremental bundle boundaries and Explore comparison (2026-12-07)

- Previous Web 47744915463 (including Layout Quality) and performance 47745032398 passed. Verify 47745077356 passed generation, material coverage and both static browser jobs; Core failed only the single body-slot fixture. The current planner permits automatic placement in a compatible body section. Align the fixture with that behavior while retaining explicit assembly, replay and header rejection assertions. No Core algorithm change.
- Completed performance job 146384779250, 390px Chromium, three-run median initial ready time (historical baseline → previous checkpoint): pricing 212→129 ms, palette library 169→137 ms, Studio swap 157→169 ms, Studio ERP 151→183 ms, Explore compare 234→499 ms. Pricing entry Core calls 36→0; Explore 0→0. These are preceding-pass results, not evidence of this pass.
- Mobile chart catalog observed 501727 decoded script bytes on entry; three same-context category round trips retained median 1112084 additional heap bytes after forced GC, document delta 0. Cache warm-up or legitimate state may contribute; not a leak diagnosis.
- Separate client entry modules for swap options, content form, chart form and universal back button. Share navigation hook and preserve compatibility exports. Exact option verdict and URL contracts unchanged; actual Next chunk savings require measurement.
- Explore uses render-local lazy option-list memoization and reuses normalized request/verdict in selectors and output cards. Secondary SVG lazy loads, Studio links do not prefetch; primary remains eager. Browser regression scrolls each image into view and verifies decode. No cross-user cache.
- Comparison workflow defaults to fixed recent checkpoint 550b9b96; extended scenarios run on both recent builds. Manual historical baseline 73b45c51 remains selectable, extended scenarios current-only. Superseded automatic comparisons cancel; manual comparisons are isolated.
- New runtime verification and incremental bundle measurements pending. Real iPhone performance, isolated hydration and actual Explore regression root cause remain unverified. Set regression budgets only from repeatable comparable evidence.


## Catalog native history and single active Studio preview (2026-12-07)

- Prior checkpoint 5c593f94 was still running Verify/Web/performance at the start of this pass. Verify and Web were superseded during direct-main updates; cancellation is not a product-test failure or a pass. Do not claim the preceding boundary split's incremental speedup before complete evidence.
- Components category/search/page/family changes are client-only presentation over static JSON and build-fixed metadata. Use Next native history integration and current search params rather than router.push/RSC navigation. Direct URLs and back/forward remain supported. Bind result rows/count/status to the exact category/query/page key, abort obsolete loads, and do not display another category's stale rows. Browser regression checks back/forward, family selection, no extra RSC and only the first uncached category chunk request.
- Studio swap passes a single validated render URL and title to the client device preview. Create only the active viewport's SVG element rather than serializing two eager server-rendered elements. This addresses possible resource hint/preload of the inactive image. Existing dimensions, render request, CSS scaling, device history behavior and error branch remain intact. Browser regressions check actual requested widths on initial entry and device change for both widths. Actual request savings remain pending.
- Catalog parsed payload cache is bounded by 12 entries, 60-second TTL and a 2 MiB serialized UTF-16 size estimate. Prune expired entries on access, evict LRU entries to fit the estimate and return oversized data without caching it. This is not an actual heap cap; oversized search index payloads may require repeated fetch/parse. Verified all four cache unit tests locally under Node 22.16.0 with source/test Git blob hashes f9220a1508eee551750152b2c3d659f992f806ed and 4055ad27f4852a790ebe67d4eca89a5442cc6985 matching the pushed versions.
- Performance probe now records two consecutive intervals of three category round trips with post-GC checkpoints and reports both builds, distinguishing initial retained growth from subsequent growth. Record SVG request counts and actual requested viewport widths in raw observations; resource size is still measured separately. Do not equate either metric to device FPS or an isolated memory-leak diagnosis.
- Full local build unavailable because github.com DNS does not resolve in this environment. Latest Web/Verify and incremental performance comparison are required. Do not change Core contracts or set hard timing gates before confirming repeatability.


## Shared Select scroll and validation render pass (2026-12-07)

- At entry, prior Verify 47784843706, Web 47784569192 and performance 47784648308 were still running. No new completed incremental numbers. Keep a single logical main update for this pass rather than triggering CI for each file.
- Common Select avoids grouping closed lists; open lists group in linear time with original option identities and keyboard indices. Identical visible-value reports are suppressed; popup geometry updates coalesce to one animation frame, identical placement retains state, mobile sheet ignores document scroll repositioning, and active-option scrolling reacts to opening/keyboard focus or placement mode changes rather than every popover coordinate update. Cancel pending frames on close/unmount.
- SwapSelect keeps the viewport validation callback stable across verdict-only state updates, memoizes the mutable value set, and retains scope/sequence checks. No unverified value becomes selectable; no change to Core requests, batch limit or rejection semantics.
- Added unit coverage of option grouping and placement equality. Existing keyboard, mobile, accessibility and option-verdict browser tests remain required. Full build and real browser performance remain unverified in this environment.


## Coverage repair and low-CPU directional scroll evidence (2026-12-07)

- Verify 47786005442: Core, generated and both static browser jobs passed. Material coverage alone failed because the split Studio option implementation moved the actual availability endpoint call from AssembleControls.tsx to SwapSelect.tsx. Correct both surface source mappings and the corresponding two paths in the committed manifest; verified all original required tokens remain present. No proof predicates, counts or quality levels changed. Regeneration still required in CI. Earlier Web Layout Quality passed, general Web was in flight at entry.
- Resource timing had doubled backslashes in suffix regex literals, so static SVG/CSS requests and preloaded scripts were underclassified. Use a standalone URL classifier with exact suffixes and explicit dynamic SVG query; unit fixtures cover cached zero transfer, unknown sizes and cross-origin exclusion. Earlier static SVG/CSS byte measurements should not be relied on.
- Keep standard profile and add separate mobile CPU 4x profile for chart catalog, palette library, pricing and Studio swap. Three full-page down/up cycles from initial unfiltered page, 1500 ms per leg, per-direction frame intervals, measured distance/range, and entry TTFB/DCL. Three fresh contexts per route per build. This is synthetic Chromium renderer pressure, not an iPhone or actual touch input benchmark.
- Recent comparison now uses the last measured checkpoint a40214bd; run both profiles in one production-build pair. Historical baseline remains selectable and standard-only. No timing threshold or user-visible speedup claim before measurements; actual test execution is pending.


- Completed Web 47786005429 general E2E: 431 passed, 1 skipped, 1 failed (mobile W6b full purpose-family pagination). The old test waited for the URL and a generic non-busy state; with native history that can observe the previous committed page before React sees the new query. Expose the successful chunk's actual page as data-loaded-page, bind pager controls to that page (including clamped direct URLs), and wait for the exact loaded page in the full inventory assertion. Add a delayed-chunk regression ensuring old rows are not exposed once the new query is committed. This addresses the observed race hypothesis without weakening the full registry equality assertion; rerun Web to confirm.


## Speculative route work and palette filter isolation (2026-12-07)

- At pass entry, Verify 47791468558 had generated success; remaining coverage/Core/static-browser jobs, Web 47791468729 and low-CPU comparison 47791175760 were still running. Do not claim new stress evidence or the coverage/pagination fixes are verified yet.
- Last completed comparison 47784648308 observed 8 RSC requests at mobile palette entry and 2 at purpose pricing entry. The remaining default Next Link prefetch in MaterialsNav, SiteFooter and the purpose detail return link is a concrete source of speculative route work. Disable prefetch on those links and on styles-page filters/Studio handoffs; navigation remains enabled on explicit click. Evaluate the exact count with the next production measurement rather than assuming all prior requests came from these links.
- Palette workbench constructs search/facet indices only on the library tab and memoizes the current slice and seed parsing. No registry filtering rules or Core compatibility checks change.
- Added a production mobile regression: observe RSC requests during initial palette entry, scrolling and local search, require none, then navigate to the selected palette's set view. Existing zero-compile, bounded previews and full catalog checks remain intact. New test and full browser verification pending.
- One fast-forward commit for this pass; the running performance workflow is not retriggered because its script/workflow paths are unchanged. Use its results as evidence for the previous checkpoint only. Avoid arbitrary timing thresholds before obtaining stable low-CPU observations.


## Cold Explore comparison: exact build-time verdict evidence (2026-12-07)

- All Verify and Web jobs passed on e534f4b6 (47793036121 and 47793036031). Performance comparison 47791175760 passed for its earlier current checkpoint 1e835078. CPU 4x stress: 390px chart catalog, palette, pricing and Studio showed median directional p95 frame intervals 16.7–16.8 ms; chart catalog accumulated 3197 ms renderer task time during 9.17 s and 2 slow downward frames (median), 0 upward. No observed upward-scroll asymmetry in Chromium; real iOS remains unverified.
- First standard Explore sample of each process had 212 Core calls and TTFB 9154.6 → 8881.4 ms; warm samples used zero Core calls and TTFB 20–39 ms in the current build. The median hides this cold path. This dominates the measured initial bottleneck.
- Generate compact exact default SaaS palette compatibility evidence during Web sync-static using the same readState/withMaterialChoice/requestOf, Core public API and versioned preview key. No generated site/ changes or hundreds of additional SVGs. Store only success or deterministic rejection reason; fail generation on missing registry, duplicate keys or internal/transient failure. Runtime checks schema/version and exact key; absent/stale/malformed file or a different user filter falls back to live Core. Explicit deployment file tracing. Existing pre-generated preview evidence remains first priority and actual selected SVGs still use the original render path.
- Target: remove the unfiltered 210-option cold Core sweep, leaving at most the two actual selected preview assemblies. This shifts the compatibility work to build rather than eliminating it. Other purpose/filter combinations intentionally remain live; no new speed result yet. Added unit cases for malformed/stale evidence, transient errors and exact key misses, and browser check of complete option count and runtime Core-call bound.
- Next incremental performance comparison uses e534f4b6 (latest fully passing Web/Verify checkpoint), keeping historical mode and both standard/CPU 4x profiles. Check cold sample separately from warm median and verify prefetch removal with new measurements.


## Chart CSS payload experiment (2026-12-07)

- Latest completed stress evidence: 24 chart cards, 23 SVG requests after entry, ~3197 ms renderer task time across three full-page round trips at CPU 4x. Upward p95 remained 16.8 ms, no median slow upward frames; do not claim iOS issue reproduced.
- Inspected actual ERP quarterly revenue specimen: 53,468 characters, style block ends around offset 50,397. It contains the whole compiled page stylesheet, including unrelated buttons, forms, navigation and page headers. The chart SVG, data, caption, table and original generated assets must remain exact.
- Added an isolated candidate generator (PostCSS already present at 8.5.23, now declared explicitly for the experiment). Conservatively removes only rules for which every alternative starts with a literal absent class. Retains global/token/complex/unknown rules and original markup; encoded class or unsupported input keeps the original. No changes to committed site output, production runtime or Core.
- Separate workflow builds once, creates candidate files in the CI copy of public, checks exact PNG screenshot equality for every chart at intrinsic and small card geometry, and only then measures three alternating original/candidate mobile CPU4x runs. Same catalog layout and 3 cycles, first and subsequent scroll intervals reported separately; both arms use chunk interception (HTTP cache disabled), so absolute timings are not production measurements. Failed parity keeps original behavior and uploads image pairs. No claim of faster rendering or production adoption until experiment completes.
- At entry previous default Explore cold-start improvement CI was queued; do not treat it as verified. This experiment uses its own workflow and leaves the previous performance comparison untouched.


## Chart exhibition production derivatives (2026-12-08)

- Experiment 47829379640 passed 88 screenshot comparisons (44 charts at two geometries); original 2,400,482 bytes, candidate 1,462,253 bytes. Mobile decoded SVG bytes 1,315,152 → 803,504; frame p95 essentially unchanged. The next Web build now generates content-hashed derivatives only for registered chart previews and rewrites copied catalog/search rows. Original site/, preview routes, Core and export bytes remain unchanged. The experiment now tests the actual generated deployment derivatives and explicitly switches both arms. New build, Web and pixel-parity CI still required.
- Web 47829379657: boundary 9/9, unit 243/243, general E2E 434/435, matrix 30/30; ERP selection first RSC 5948 ms exceeded the existing 5000 ms budget. Do not relax it. Explore comparison 47828225516: first mobile entry 14545 → 1708 ms and 212 → 2 Core calls. Studio swap first entry remained ~5022 ms. ERP/Studio latency diagnosis remains open.


## Studio cold search work reduction (2026-12-08)

- Core page exploration used an eager all-set check for each palette even though this preliminary gate only needs one passing set; the remaining pairs required by recommendation/evaluation are still checked in those stages. Short-circuit after the first passing set, preserving the full list and first reason when all fail. Memoize request-local type binding viability across repeated palette/set loops. No reduced beam, relation checks, candidate limit or ranking change.
- Generate the same diversity ordering lazily as assembly requests candidates. Full diversify output is unchanged; a single-result Studio request no longer eagerly ranks the unused suffix. Added regression tests for early exit, failure text, no-check/empty cases and independent greedy order. Core/Verify byte regeneration, Web 5s assertion and production timing still need rerun. No latency improvement or closure claim yet.

- Next incremental comparison baseline is 907295d8 (the measured Explore improvement before chart promotion and Core search reduction). The existing production benchmark now records the actual custom-title Studio ERP context click as an extended action, including first RSC response and UI-ready time; historical mode is retained. Core page-search changes trigger measurement automatically. The separate strict 5s Web regression is unchanged.


## Measured Studio gains and relation-check reuse (2026-12-08)

- Comparison 47939701260 (907295d8 → 8213b10): first 390px Studio swap sample 5448 → 1788 ms, TTFB 2692 → 838 ms, 2 Core calls in both; warm samples ~180–193 ms. The ERP click in Web 47939553333 passed at 327.6 ms first response / 354.6 ms UI-ready (previous failed run 5948 ms). The controlled comparison's first ERP click was 270 → 291 ms, so the earlier cross-run failure is not a controlled speedup. Web general 436/436, matrix 30/30. Chart production experiment 47939249721 passed. Verify 47939701162 passed Core, coverage and static browser; generated failed only on the copied site/src/platform/page.mjs. Sync the exact source blob 8fe52ce6592eada22dbd80a8e1f13d58905ee9d5 identified by the CI diff, without changing generated gates.
- Index graph checks by material kind pair; do not cache empty checks. Reuse differently ordered cross-kind queries with the same declared argument order; same-kind order stays distinct. Preserve per-check context by default. Only palette-subtoken explicitly projects its cache context to mode, because bindColor does not use page/domain/density; all-modes remains distinct. Per-check results remain bounded and details cloned on return. This avoids repeating expensive color binding across unrelated UI contexts without weakening compatibility checks. Added regression coverage for context isolation, check ordering, detail cloning, same-kind direction, no-match behavior, and the real color check projection. Sync static copies alongside source and rerun existing gates. No new performance claim until measured.

- Add a separate fresh-process Core profiler to the performance workflow. Four synthetic page requests (dashboard, ERP, SaaS, dark) run three independently launched Node processes each, with module import, first assembly and warm assembly recorded separately. A fourth process samples CPU stacks during its first assembly; timings from that instrumented process are not used in the latency medians. Exact full-envelope hashes must agree across repetitions and recent baseline/current; historical mode does not assert cross-version byte equality. Profiles and JSON are uploaded alongside the existing browser evidence. This is service-level evidence, not WebKit/device latency.


## Client control initialization pass (2026-12-08)

- Studio swap controls: unvalidated domain/icon controls no longer instantiate verdict queues and effects. Validated controls derive pending options once per scope/epoch rather than copying pending state in an effect and rerendering on every query change. Include all option metadata in the scope; preserve pending lock, exact Core responses, batch bounds and abort behavior. Epoch guard prevents reviving previous verdicts on A→B→A navigation. Added focused unit regression.
- Shared Select uses one media-query listener and placement effect while open; the old separate narrow state/effect forced a second placement cycle on first mobile open. Resize and breakpoint updates still schedule placement, keyboard and focus semantics stay intact.
- Chart edit client receives only its three chart query fields rather than the full assembly state; parse initial state lazily and reparse on actual source changes, not every edit or initial mount effect. Existing exact chart transport and Core validation unchanged.
- These changes target client allocations, repeated render/placement and serialization, not a measured JS bundle size reduction. Existing Web E2E and resource timing remain the evidence gates; fresh profiling from the previous pass is still pending.


## Relation cache measurements and generated parity repair (2026-12-08)

- Comparison 47951654074: dashboard cold 734.86 → 700.82 ms / warm 16.50 → 14.17; ERP 730.94 → 708.13 / 18.50 → 16.01; landing 668.05 → 641.38 / 19.02 → 18.02; dark 717.80 → 687.31 / 16.24 → 14.13. All four full-envelope SHA-256 hashes match. CPU samples still identify color conversion as a hotspot.
- Verify 47953395953 failed only on the generated standalone gallery inline bundle, not Core, coverage or static browser. Apply its exact four generated diff hunks and verify the resulting Git blob starts with the CI-reported 3a2386f. Preserve generated verification.
- Web 47953395897: boundary 9/9, unit 244/244, ERP first RSC 95.5 ms, general E2E 435 passed / 1 skipped / 1 failed. The remaining catalog test assumed network idle meant a client chunk was committed (zero cards read after URL change). Wait for the existing panel readiness contract and retry exact cardinality assertions instead; keep 24/20 counts and user flow unchanged. This is a test synchronization diagnosis, not proof that the UI has no race; rerun required.


## Client dependency boundary and mobile WebKit evidence (2026-12-08)

- Chart catalog imports a small chart-only handoff leaf instead of the general Studio URL writer and scenario-content dependency chain. Re-export from the original materials link module; exact URL equality against writeState and all registered chart presets is covered by a unit test. No measured bundle byte savings claimed yet; production tree shaking may already eliminate some code.
- Add an opt-in WebKit iPhone 13 profile to Playwright and a separate bounded CI job. Four 390px routes exercise three full down/up cycles, log direction-specific frame samples and check endpoints, page errors, horizontal overflow and chart image readiness after revisiting. Existing exhibition and shared Select functional tests also run. Chromium suite stays separate and does not execute the extra scroll probe. Linux WebKit with an emulated viewport is not actual iOS Safari/GPU/touch measurement; timing is diagnostic and not an invented FPS gate.


## Exact color conversion hot-path reduction (2026-12-08)

- Core profile 47951654074 identifies RGB parsing and luminance/CIELAB conversions as leading self-time costs. Parse the two primitive string swatches once per mix; use a 256-entry channel transfer lookup evaluated with the original formula; preserve floating point addition order. Bounded FIFO luminance (4096), ramp (2048), and private Lab (4096) caches avoid recomputing pure results. Return fresh ramp objects to protect callers from cache mutation. Compute each Lab operand once per distance; no approximation, threshold, color selection, or ordering changes.
- Add independent pre-change formula tests over every channel byte, thousands of deterministic RGB pairs, mix/ramp/readability and mutation/eviction cases. Synchronize site/src copies and the standalone gallery inline module blocks in the same commit; generated gate remains unchanged. Frontend performance comparison baseline advances to 01c100b, and the primitive token module triggers the workflow. No measured whole-Core speedup claim until CI comparison completes.


## First WebKit evidence and targeted chart experiment (2026-12-08)

- WebKit 47959364434: 390px, three full 1.5s down/up legs each. Chart catalog range 12615px, down p95 66ms (78/96 frames >33.34ms), up p95 74ms (66/78); palette 31/31ms, purpose pricing 25/22ms, Studio 27/25ms. All scroll endpoints and horizontal overflow assertions passed. This isolates chart exhibition as a priority, but does not establish that SVG alone caused the stalls or reproduce native iOS gesture timing.
- Functional tests 24/25 passed; desktop outside-click test timed out under mobile modal overlay. Set explicit desktop context for the desktop mouse tests and independently test the mobile backdrop tap. No timeout increase or skipping of the failed functional assertion. Rerun to verify diagnosis.
- Controlled WebKit chart experiment: existing SVG, identical SVG with content-visibility disabled, and same displayed geometry rasterized at DPR 3. Two alternating arm orders, three full scroll cycles per arm, same URL interception/cache policy and viewport. Collect actual frame intervals, stable scroll geometry, payload evidence and every displayed image's pixel hash on the first run; PNGs remain experimental, not shipped. The experiment separates the SVG rendering hypothesis from containment behavior; results are not yet available and cross-engine raster visual fidelity needs separate proof before adoption.

- Add a separate opt-in Chromium retention soak step to the mobile evidence workflow, reusing the production build. Two independent browser sessions each warm up three round trips, then complete 24 measured round trips: catalog categories/search/pagination/back, and Studio 390↔1280 presentation. Record post-GC heap, documents, DOM nodes and JS listeners at rounds 0/6/12/18/24 and interval deltas. Assert real UI state, exact chart counts, single Studio image, no iframe or device-only RSC regression. No arbitrary heap threshold or leak verdict: forced GC misses decoded images, native/GPU memory and iOS behavior; inspect consecutive intervals before deciding a regression. Normal Chromium Web E2E excludes both experimental suites.


## Adopt measured mobile chart paint policy (2026-12-08)

- WebKit run 47961335161, six full directional cycles per arm: existing SVG auto containment median per-leg p95 down/up 58.5/73ms, no containment 36/29ms, raster with auto containment 61.5/75ms. All ranges 12615px, same endpoints. Raster only 23/24 exact pixel hashes; intercepted Resource Timing sizes unavailable, not zero. Adopt visible for chart preview boxes below 600px only, retain fixed ratios, native lazy/async SVG loading, existing assets and desktop/nonchart containment. Explicitly restore historical auto for control arms and measure the actual production candidate. Chromium comparison baseline f492f6c; no cross-browser speedup claimed before run.
- Color optimization comparison 47959821138: dashboard 734.59→454.41ms, ERP 729.17→462.82, landing 651.05→398.24, dark 702.93→431.66; exact envelopes all identical. Verify 47961335134 all jobs passed; Web boundary 9, unit 245, general 435 passed/1 skipped/1 failed, matrix 30 passed. Failure in both browser suites was the mobile backdrop assertion accidentally inserted into keyboard test; move it to the intended touch-enabled mobile case. Preserve desktop and keyboard coverage.
- Retention initial soak: catalog +449380 bytes / +24 nodes over 24 rounds, Studio +439312 bytes / 0 nodes; document/listener deltas zero. Catalog interval heap growth decreases; not proof of leak. Normal navigation grows history by design. Add a fixed-history comparison using the same round trips and back navigation, report history length alongside retained metrics and assert bounded history after warmup. Do not alter user navigation semantics or claim leak fix without evidence.


## Final integration audit: catalog entry metadata (2026-12-08)

- /components previously parsed the entire generated catalog index on every server entry to project only category counts and family options. Current source contains 756 rows, 572028 UTF-16 code units; the exact compact projection serializes to 954 code units (12 families). Cache only this projection per production server process, not the full material array. First request still parses the canonical index, development still reads fresh metadata, and static files/URLs stay unchanged. These are serialized lengths, not measured heap or TTFB improvement.
- Blank catalog queries perform category membership only, avoiding needless string building and locale case conversion. Preserve search semantics (non-empty search still spans all categories) and array ownership. Added unit coverage for exact projection and blank-query behavior.
- Prior mobile WebKit run 47964091910 reported a functional-step failure while its comparison and memory steps were still running at review time; job logs not yet available. Do not mark mobile release evidence complete until the latest functional and performance runs finish.


## Applied WebKit performance evidence and mobile sheet interaction correction (2026-12-08)

- Production policy run 47964091910: chart range 12615px unchanged, down/up p95 31/23ms vs the previous 72/72ms; slow frames 6/1 vs 72/67. Same scripted scroll procedure, separate runner jobs; real iPhone gestures remain unmeasured.
- Retention comparison: normal catalog history 12→50, post-GC heap +518260 bytes and nodes +24; bounded history 6→6, heap +609480 and nodes +24. Both listeners/documents unchanged. History length alone does not explain node growth. Studio +528352 bytes, no nodes/documents/listeners growth, history 2→2. Keep diagnostic classification; no proof of an unbounded leak.
- WebKit functional 25/26: mobile backdrop tap removed the trigger from the page (failure at value assertion after dismissal). Select's document pointerdown listener previously treated the backdrop as outside the popup and unmounted it before touch compatibility click. Give the backdrop ownership of its full gesture; dismiss on its own click, preserve the existing focus restore, and test that it remains mounted through pointerdown and the real tap leaves /dev/ui and selection intact. The exact causal hypothesis must be confirmed by browser rerun; no timeout increase or skipped assertion.


## Catalog retention attribution (2026-12-08)

- The two 24-round runs both retained exactly one additional CDP node per round regardless of history length. A history-only explanation is insufficient. Avoid application changes based on renderer-wide counts alone.
- Independent Chromium production diagnosis compares 96 bounded-history round trips per driver (locator clicks versus direct history push/back), with three warmups. Same routes, exact counts and reverse transitions. Samples at 0/6/24/48/72/96, per-action samples for first/last cycles, connected document/tree counts (including open shadow roots), forced-GC renderer counters, and start/end heap snapshot native detachedness/name counts plus immediate non-weak incoming edge groups. Heap snapshot summaries are diagnostic, not full retaining paths or native/GPU memory. No raw heap uploaded. Schema-adaptive summary covered by small fixture tests. Independent workflow avoids restarting Web/mobile performance measurements; no UI policy change or leak claim until evidence arrives.


## Automated pass closeout (2026-12-08)

All required automated workflow runs and both retention drivers completed successfully. See [Frontend performance closeout](frontend-performance-closeout.md) for the exact source SHAs, measured results, skipped-test disclosure, memory interpretation, and real-device acceptance checklist. Stop speculative changes until a concrete regression or device observation warrants reopening a task.
