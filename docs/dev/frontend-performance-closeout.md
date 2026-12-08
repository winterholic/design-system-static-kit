# Frontend performance closeout — 2026-12-08

## Decision

Close the current automated optimization pass. Retain the existing product implementation; do not redesign catalogs, add more caches, rasterize chart specimens, or change navigation semantics without a demonstrated regression. This is a verification checkpoint, **not** a claim of native iOS performance, zero memory leaks, or a production release.

Product checkpoint: `2055ff7b63db9cffe07737d4a61e9b6948acbd2d`. Evidence checkpoint: `a8f851dd44501d528a37f93d7debdfc31795038d` (diagnosis scripts, fixture tests, workflow and documentation only after the product checkpoint).

## Verification matrix

| Evidence | Source SHA | Result | Run |
|---|---|---|---|
| Core and static generated parity, coverage, static browser | a8f851d | Verify success; Node 1587 pass / 2 skip / 0 fail; static browser 626 general + 18 families pass | [47965528035](https://github.com/winterholic/design-system-static-kit/actions/runs/47965528035) |
| Web boundary, unit, build, typecheck, general E2E, Studio matrix | 2055ff7 | 9 boundary, 247 unit, 437 general E2E pass / 1 skip, 30 matrix pass; workflow success | [47964948312](https://github.com/winterholic/design-system-static-kit/actions/runs/47964948312) |
| Web Layout Quality | 2055ff7 | 36 Node tests and 5 browser tests pass | [47964948312](https://github.com/winterholic/design-system-static-kit/actions/runs/47964948312) |
| WebKit + chart experiment + Chromium 24-round soak | 2055ff7 | 26 + 1 + 3 tests pass, including the backdrop gesture regression | [47964948306](https://github.com/winterholic/design-system-static-kit/actions/runs/47964948306) |
| Production before/after browser stress | f709650 vs f492f6c | success; full Core envelope hash parity across four fixtures | [47964091938](https://github.com/winterholic/design-system-static-kit/actions/runs/47964091938) |
| 96-round retention attribution | a8f851d | success, two independent browser contexts, bounded history, heap summary fixture tests | [47965528068](https://github.com/winterholic/design-system-static-kit/actions/runs/47965528068) |

The two Core skips explicitly require a compiled Next .next route module (not present in the Core test job); the general Web skip is the measurement-hook test in studio-probe.spec.mjs. Do not count skips as passes or remove their conditions. The full performance comparison predates the last compact catalog metadata and backdrop corrections; later Web and WebKit runs cover those changes.

## Measured performance

These are separate controlled experiments, not a single cumulative benchmark. Do not multiply percentages or mix cold/warm results.

| Change | Before | After | Evidence |
|---|---:|---:|---|
| Default Explore mobile initial ready | 14545 ms | 1708 ms | [47828225516](https://github.com/winterholic/design-system-static-kit/actions/runs/47828225516), Core calls 212→2, default context only |
| Initial Studio swap | 5448 ms | 1788 ms | earlier comparison documented in [performance ledger](frontend-performance-pass-1.md); Core calls 2→2 |
| 44 chart SVG payloads | 2400482 bytes | 1462253 bytes | [47829379640](https://github.com/winterholic/design-system-static-kit/actions/runs/47829379640), 88/88 Chromium pixel matches |
| Cold Core dashboard | 734.59 ms | 454.41 ms | [47959821138](https://github.com/winterholic/design-system-static-kit/actions/runs/47959821138), exact full envelope |
| Cold Core ERP | 729.17 ms | 462.82 ms | same comparison |
| Cold Core landing | 651.05 ms | 398.24 ms | same comparison |
| Cold Core dark | 702.93 ms | 431.66 ms | same comparison |
| Mobile chart Chromium renderer TaskDuration, median, 3 full scroll cycles, 4x CPU | 1711.57 ms | 602.69 ms | [47964091938](https://github.com/winterholic/design-system-static-kit/actions/runs/47964091938), 64.8% lower; range 12615px, p95 remained 16.7–16.8ms, zero slow frames both |
| Mobile chart WebKit down/up p95 | 72 / 72 ms | 31 / 23 ms | separate [before](https://github.com/winterholic/design-system-static-kit/actions/runs/47961335161) and [after](https://github.com/winterholic/design-system-static-kit/actions/runs/47964091910) runs; later [2055ff7](https://github.com/winterholic/design-system-static-kit/actions/runs/47964948306) 42 / 28ms, 21 / 0 slow frames |

The controlled WebKit arm comparison motivated the mobile-only content-visibility change. PNG candidate rejected: no speed benefit and 23/24 exact screenshot hashes. Keep SVG, native lazy loading, existing card counts and fixed geometry. Chromium mobile chart decoded entry JS in the last controlled comparison was unchanged at 496551 bytes, not an entire bundle inventory. Cold server overview caching has a structural 572028→954 character projection result, not a measured TTFB reduction.

## Retention conclusion

The latest 96-round diagnosis used three warmups, same route sequence and history length 6, and start/end GC heap snapshots. Both drivers had 852 connected nodes at every checkpoint and zero identified native detached nodes at both snapshots.

| Driver | GC heap start→end | Renderer nodes start→end | Documents | JS event listeners |
|---|---:|---:|---:|---:|
| Locator interactions | 5389788→6253968 bytes (+864180) | 3026→1758 | 16→8 | 455→450 |
| Direct history | 4367168→4937804 bytes (+570636) | 1636→1636 | 8→8 | 437→437 |

Locator renderer nodes rose by one per round through 72, then fell by the final checkpoint; direct-history counts returned to baseline. The renderer-wide count includes more than the connected application DOM. The data does not establish which object accounted for every transient node; zero identified detached nodes is limited to the snapshot classifier. The heap increases remain real, and these finite observations do not establish an indefinite plateau or rule out native/GPU/image memory issues. No additional application memory fix is justified from this evidence alone. Keep the independent diagnostic workflow for reproduction if symptoms recur.

## Real-device acceptance (remaining)

Use the deployed build that contains product checkpoint 2055ff7 or a later verified SHA; note the actual build SHA, iOS/Safari version, device, power/thermal state, viewport, and network. Avoid combining old cached assets with a new deployment.

- On iPhone Safari, open Components → Charts at mobile width. Scroll from first to last card and back three times, repeat with a warm page, then page 2 and back. Check for stutter, blank or incorrect previews, horizontal overflow and unwanted scroll jumps.
- Compare palette library, purpose pricing and Studio scroll in the same session; do not require WebKit CI FPS to equal real device FPS.
- Open a Studio dropdown, choose a value, reopen and tap the backdrop. The page must not navigate, the selection must remain, and the list must close. Check both desktop and mobile widths where available.
- Repeat Studio 390/1280 preview switching and material option changes; verify the selected URL/state and visible image remain consistent. Use a native memory/thermal trace only if a reproducible issue remains.
- If a symptom is reproducible, record route, actions, direction, frequency, device conditions and build SHA. Reopen only the affected task with the relevant existing workflow or a focused device trace. No speculative optimization pass is required.

No real-device testing or deployment action was performed as part of this closeout.
