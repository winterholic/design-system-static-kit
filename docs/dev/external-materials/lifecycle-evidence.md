# EXT-13E — active sandbox lifecycle evidence

2026-12-13 KST. Default-state performance run 49116518810 (candidate #67) measured 288/288 cases, zero automated runtime/overflow/reduced-motion findings. This is a separate representative active-state diagnostic; no automatic promotion.

Six closed presets cover CSS animation (border-beam, aurora-text), WAAPI (gesture), and interval-backed sequences (number-ticker, terminal, animated-list). Both modes: 12 cases, 20 active mount/detach cycles each, total 240. The actual Core standalone is loaded in a fresh sandboxed srcdoc preview, with external network blocked. Browser init instrumentation counts pending timeout/interval/RAF handles; document.getAnimations measures running animations. Normal activation must actually start work, reduced-motion activation must remain idle, switching to reduced motion must return to idle, and supported JS runtimes must stop after a synthetic pagehide event. Each cycle starts active work and then removes the iframe, observing actual frame detachment. Chromium CDP DOM counters and heap snapshots before/after forced GC are reported, not treated as proof that all references or GPU resources are reclaimed. No invented heap thresholds, physical background visibility claim, or blanket 35-preset coverage. This probe does not measure all listeners, observers, workers, GPU resources, or cross-device memory pressure.

```sh
node --test tests/external-lifecycle-plan.test.mjs
node scripts/design-qa/external-lifecycle-audit.mjs .qa/external-lifecycle
```

Exact-head browser CI and runtime measurements pending. Any failed activation, cleanup check, detachment, or boundary observation is retained as a failed case in the report. No production code, schema, dependencies or registry modifications.

## Version 2 — matched retention trajectories

Historical run 49117094199 passed 12/12 active cases and 240/240 active detachments. Its after-GC heap growth (~1.4–2.9 MB) is not sufficient to establish a leak: first-use and automation overhead were not controlled.

Version 2 preserves those tests and adds three fresh-context lanes per case: empty sandbox, identical candidate without activation, identical candidate with verified activation. Each lane warms up three mount/detach cycles, then observes 0/1/5/20/40 checkpoints after settling and GC. 36 lanes, 1,440 measured mount/detach cycles plus 108 warm-up cycles; original 240 active cycles are separate. Light/dark reverse lane order. Dispose temporary iframe element handles. Retain raw CDP page-target counters, delta from each lane's own zero, inactive-minus-empty and active-minus-inactive trajectories. Missing/invalid samples fail completeness. No thresholds or automatic leak classification. Browser automation and renderer-process sharing can still influence counters; this does not prove GPU, worker, listener or retained-object reclamation. Exact browser CI pending; pure summary smoke checked with synthetic data. No production changes.
