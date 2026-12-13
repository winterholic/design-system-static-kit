# EXT-13D — actual external candidate performance baseline

2026-12-13 KST. No registry or production output changes. This separate diagnostic compares the exact standalone Core output for every external study with its actual shared KPI base assembly (identical tokens, content, density and visual defaults).

- 35 presets × two modes × 390/1280 widths × reduced/normal motion = 280 candidate cases, plus 8 matched baseline cases. Matrix is derived from Core IDs rather than a hardcoded count.
- Per case: replay byte equality, SHA-256, HTML/raw gzip/CSS/script bytes, compile and browser setContent latency, DOM/canvas/iframe counts, horizontal overflow, active default-state CSS/WAAPI animations, twelve frame intervals and p95, optional Chromium JS heap observation, page errors and blocked requests. Each page has a fresh context and no external network.
- Timing includes browser/runner overhead and is not LCP, FPS certification, peak memory, or a user interaction benchmark. Sample window is short; no assertion of zero RAF loops, cleanup, accessibility completeness, or physical mobile device performance. Reduced motion and overflow findings are reported, not hidden. No performance pass budget is invented from an unmeasured baseline.
- Every measured row is matched to the baseline of the same mode/width/motion preference; incomplete or duplicate coverage, invalid metrics or replay failure fails the diagnostic. Runtime/overflow/reduced-motion findings are separately reviewable. No automatic promotion.
- Source SHA, tracked worktree dirty flag, Node/browser/host metadata and raw observations included in JSON. GitHub artifact is attached even if the diagnostic fails.

```sh
node --test tests/external-performance-plan.test.mjs
node scripts/design-qa/external-performance-audit.mjs .qa/external-performance
```

Synthetic matrix and completeness helper checked in connector; actual Core compilation, Chromium measurement, and repository tests pending exact candidate CI. Next: inspect actual report, fix material-specific findings, establish budgets from repeated baseline measurements, and add explicit activation, visibility and 20-cycle resource recovery probes. Human review remains pending.

## Version 2 measurement correction (2026-12-13 KST)

Historical run 49116518810 remains version 1 evidence: 288/288 default-state cases, zero runtime-boundary/overflow/reduced-motion findings. It must not be compared as a directly equivalent timing or heap benchmark. Its exposed performance.memory readings were all 10,000,000 bytes, and the first baseline compile included cold-start work.

The new report uses three measured rounds (864 samples for the current 288-case matrix), a separate compiler/browser warm-up, and matched per-round baselines with rotating/reversing case order. Each sample still has a fresh context. CDP Runtime.getHeapUsage and Memory.getDOMCounters run after timed observations and explicit GC; all raw samples and median paired deltas are retained. Aggregate timing/heap values are medians; overflow, canvas/iframe and active-animation counts use maxima, and request/error observations are retained across repeats. Missing samples, output drift and invalid CDP metrics fail completeness. Report version 2 is explicit; old artifacts are unchanged.

This is a warmed default-state diagnostic, not cold start, a peak heap measure, a memory-leak proof, a physical-device benchmark or a performance budget. Browser/automation overhead remains. Exact new CI pending; synthetic helper validation covers paired deltas, missing samples and repeat output drift. No production render changes.
