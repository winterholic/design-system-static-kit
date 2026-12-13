# EXT-13E — active sandbox lifecycle evidence

2026-12-13 KST. Default-state performance run 49116518810 (candidate #67) measured 288/288 cases, zero automated runtime/overflow/reduced-motion findings. This is a separate representative active-state diagnostic; no automatic promotion.

Six closed presets cover CSS animation (border-beam, aurora-text), WAAPI (gesture), and interval-backed sequences (number-ticker, terminal, animated-list). Both modes: 12 cases, 20 active mount/detach cycles each, total 240. The actual Core standalone is loaded in a fresh sandboxed srcdoc preview, with external network blocked. Browser init instrumentation counts pending timeout/interval/RAF handles; document.getAnimations measures running animations. Normal activation must actually start work, reduced-motion activation must remain idle, switching to reduced motion must return to idle, and supported JS runtimes must stop after a synthetic pagehide event. Each cycle starts active work and then removes the iframe, observing actual frame detachment. Chromium CDP DOM counters and heap snapshots before/after forced GC are reported, not treated as proof that all references or GPU resources are reclaimed. No invented heap thresholds, physical background visibility claim, or blanket 35-preset coverage. This probe does not measure all listeners, observers, workers, GPU resources, or cross-device memory pressure.

```sh
node --test tests/external-lifecycle-plan.test.mjs
node scripts/design-qa/external-lifecycle-audit.mjs .qa/external-lifecycle
```

Exact-head browser CI and runtime measurements pending. Any failed activation, cleanup check, detachment, or boundary observation is retained as a failed case in the report. No production code, schema, dependencies or registry modifications.
