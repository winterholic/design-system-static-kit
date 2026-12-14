# EXT-13 — registered control extension pilot

Opt-in content.basis="registered" is now supported by standalone cascade-select, inline-edit and angle-slider via the existing native study request and Studio editor. No new public material IDs, vendor code or changes to default specimen bytes.

- Cascade: two registered grouped-select instances; existing runtime handles keyboard and selection. Candidate-only orchestration filters the child by parent ID, clears stale values and disables unavailable choices. Composite internal values avoid cross-group collisions; empty groups use disabled internal sentinels.
- Inline edit: actual registered settings form and input/save/cancel controls; local-only commit, cancellation, focus return, bounded text and IME-aware keyboard actions. No network submission or persistent write.
- Angle: actual registered slider and independent dial/exact number complement; one local value, clamped 0–359, keyboard/pointer support and pointer capture cleanup.

Standalone-only: nested board fragment validator still rejects basis. Explicitly opt in through Studio; replay and export reuse the existing envelope. Web cases are in the isolated default-budget native editor lane. Six mode cases plus an edge-case Core test, 12 browser cases and three Studio cases added. Exact Node/Chromium/Web CI pending; no production promotion or performance claim.
