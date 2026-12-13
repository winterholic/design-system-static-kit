# Candidate routing review
Baseline 7d32debb3b35136f0d9086bb878ffda6eb7a5105. Cover all 35 external studies and 11 native catalog entries (9 materials and 2 compositions); no new registration. External domain recipes and surface composition are excluded from the material denominator. extend: 23; new-review: 14; reuse-first: 5; candidate-overlap: 2; composition-only: 2. These are authored routing proposals, not verified equivalence, final deduplication, or permission to promote.
- reuse-first: existing registered capability is the first integration choice; compare behavior, not names alone.
- extend: reuse the indicated structure/semantic contract; proposed behavior/effect may need a new bounded axis or implementation.
- new-review: distinct capability to investigate; any listed existing ID is a related anchor, not a duplicate verdict.
- candidate-overlap: compare isolated specimens before choosing one implementation.
- composition-only: never inflate primitive count.
Run `node scripts/external-materials/check-candidate-routing.mjs`. It validates exact live candidate coverage, real existing target IDs, references and composition classification. Synthetic positive/negative helper smoke passed; exact Core/CI pending. Human visual review, rights closure, actual task compatibility, replay, channel parity and X0–X8 still apply. No public API, registry, renderer, licensing or promotion ledger changes.
