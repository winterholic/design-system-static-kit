# Web experience redesign backlog — 2026-12-11

## Product goal and constraints
Static Kit is a deterministic design assembly toolkit, not a marketing site, template marketplace or freeform CSS editor. The web UI is a visual exhibition and relationship-aware navigator of the same registered materials and Core contracts used by CLI/REST/MCP. The primary user task is to discover an attractive combination, understand its materials, assemble, validate, and export it without arbitrary code generation. Preserve existing URLs, share links, exports, accessibility, Core compatibility, and measured optimization; do not invent material values or equate compatibility with aesthetic quality.

## Execution and acceptance
One coherent vertical slice per commit/PR, with regression tests and backlog evidence. Distinguish implemented, verified, merged and deployed; never mark a package complete merely because code exists. Keep Core shell integration PR #7 separate; coordinate overlapping changes before merging. No unrelated dependency upgrades or speculative caches. Existing main ada459ef has a known 390px static sidebar failure; candidate #7 has Core/preview parity failures. No regression exemptions or baseline hash updates to hide defects.

- [ ] STAB-01: resolve existing shell integration regressions, deterministic instance IDs and generated preview parity; all Verify, Web and purpose audit green; merge #7.
- [ ] UX-01: palette selection immediately exposes compatible subtoken sets in Core rank order, before full preview; distinct rejected section and reasons; preserve URL, mode, selection, back navigation, copy/export and Studio handoff. Verify nonempty and empty cases, no fabricated rank or aesthetic claim.
- [ ] UX-02: compact palette selector and split desktop palette/set explorer, mobile progressive disclosure; compare actual token role allocations and representative UI side by side, with deliberate selection for full assembly. Retain search, facets, page size and custom seeds.
- [ ] UX-03: audit routes and journeys, define Exhibition / Library / Studio / Developers IA, shared navigation and compatible redirects. Separate visual browsing from documentation and developer diagnostics.
- [ ] UX-04: unify material browsing/search/filter/detail conventions; foundations, colors, typography, components, charts, layouts, styles, motion, icons. Preserve material identity and deep links, no duplicate catalogs.
- [ ] UX-05: relationship-aware navigation beyond color (typography, visual families, component purpose/variant/state, layout slots, chart colors); derive compatibility and rank from Core; allow explicit comparisons, preserve context and user selections.
- [ ] UX-06: exhibition-first homepage and gallery, real compiled examples, page type/style filtering, material provenance and exact Studio handoff. Minimize explanatory blocks and repeated entry links.
- [ ] UX-07: Studio unified workspace (desktop material browser / preview / inspector, mobile preview with on-demand panels). Preserve old editor and assembly flows during migration, share/replay/export/undo/autosave contracts. No freeform CSS or hidden substitutions.
- [ ] UX-08: apply toolkit's own registered design tokens and compositional principles to the web shell, navigation, detail and workspace; document necessary application-only interaction exceptions.
- [ ] UX-09: audit complete pages (SaaS, ERP, finance, commerce, mobile, AI) for visual hierarchy, density, contrast, clipping, typography and actual component interaction at 390/768/1280 plus narrow 320. Improve ranking/quality checks only with reproducible evidence; retain human aesthetic review.
- [ ] UX-10: prove CLI/REST/MCP agent workflow from discovery to validated export, with example recipes and actionable diagnostics.
- [ ] PERF-01: establish same-environment pre/post route and interaction metrics for each affected slice; preserve existing performance workflows and resource budgets; measure palette → set → preview, filter, back, mobile up/down scroll, Studio, repeated navigation. Compare against latest successful checkpoint, not unrelated historical runs.
- [ ] PERF-02: preserve generated immutable narrow palette index, local filtering/history, bounded pagination and cache, lazy previews, exact color calculation reuse, no speculative prefetch, only selected combination full assembly; evaluate build-time rank projections only if measured benefit and exact parity (engine/catalog/context/mode keys); custom seeds never enter public cache.
- [ ] PERF-03: check deployed build SHA and actual iPhone Safari scroll, selection, safe area and backdrop; record device/network/thermal conditions. No claim of native acceptance from emulation.
- [ ] RELEASE-01: full Web/Verify/route audit, measured performance and accessibility review, deployment SHA check, stale route/branch/docs cleanup.

## Performance evidence and gates
See [frontend performance closeout](frontend-performance-closeout.md). Historical controlled results: Explore default mobile ready 14545→1708 ms (212→2 Core calls), Studio initial swap 5448→1788 ms, chart SVG 2400482→1462253 bytes, WebKit chart down/up p95 72/72→31/23 ms in one experiment; later checkpoint 42/28 ms. These are separate experiments, not cumulative or universal thresholds. Preserve exact response/preview parity and compare like-for-like. A meaningful regression must be diagnosed before promotion; document measured variance and scope. Keep existing keyboard, back/forward and touch assertions.

## Work log
- 2026-12-11: backlog created from product direction. UX-01 first independent slice; no feature completion claimed yet.

- UX-01 implementation: order compatible cards by actual Core rank, place list before selected preview, separate rejected sets in a disclosure, add preview/return anchors. Existing Core calls, token specimens, mode, filters and export unchanged. Browser regression assertions compare exact Core IDs, ranks and rejected count. Pending CI and performance verification; checkbox intentionally open.
