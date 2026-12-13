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
