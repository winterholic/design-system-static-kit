# EXT-13 — native paired default-state performance (2026-12-14 KST)

The nine single native candidates use the existing version-2 external diagnostic, not a separate measurement algorithm. Three native groups have their exact own KPI baseline ID and otherwise identical Core options/content. Control 3, motion 4, creative 2; neither composition is counted. Two modes × two widths × two reduced-motion preferences produce 72 candidate conditions and 24 group-matched baseline conditions, repeated three times = 288 samples. Each group retains raw observations and paired deltas separately. Do not subtract timings between different runners or conflate these with historical external observations.

```sh
node --test tests/native-performance-target.test.mjs tests/external-performance-plan.test.mjs
node scripts/design-qa/external-performance-audit.mjs .qa/native-control native-control
node scripts/design-qa/external-performance-audit.mjs .qa/native-motion native-motion
node scripts/design-qa/external-performance-audit.mjs .qa/native-creative native-creative
```

Existing external command retains the same default target and output directory. Dedicated GitHub Actions matrix produces three artifacts, including failed diagnostics when available. Shared diagnostic records exact head, target/base identity, paired per-round metrics, post-GC CDP counters, default-state motion, overflow, blocked network, page errors and deterministic replay. Core tests additionally assert actual base markup and canonical envelope replay for all 18 native mode fixtures. No performance thresholds, promotion, renderer, registry or generated assets changed. This is default-state warmed measurement, not interaction/retention/physical device or human visual certification. Actual Chromium/Node evidence must come from exact-head CI; do not update historical observation index before inspecting artifacts.
