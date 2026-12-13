# EXT-13B — candidate promotion evidence gate

2026-12-13 KST. Based on #58 head `3dcf6c37c3716033f946f3de7c10c50655dfb2bb` without changing its active CI. No new vendor bytes, registry entries or API behavior.

- `node scripts/external-materials/check-promotion.mjs` reconciles real Core preset IDs, candidate ledger, scoped rights and immutable intake observations. Missing/duplicate candidates or rights, blocked/drifting pins, mismatched licenses, missing gates/blockers, unknown historical CI references and claimed production promotion fail closed.
- `node --test tests/external-material-promotion.test.mjs` additionally verifies actual standalone attribution/provenance and exact envelope replay for every preset in both modes, plus negative cases. Root npm test includes it automatically.
- Connector pure-function check on the actual three JSON manifests and ledger-derived candidate IDs: 35 records (34 MIT, 1 Apache-2.0), 10 historical CI references, 25 without references, 0 promotions; 7 negative mutations rejected. Real Core IDs, render/replay and repository tests require Node/CI and have not been executed in this connector.
- Historical CI links are checked for structural consistency only; they are not proof of per-preset current coverage or fetched workflow status. Rights byte verification remains the existing generator/test; no production license decision is made here.
- Next: verify exact merged head, production rights/closure, measured performance, actual page compatibility and human review. Keep all EXT completion checkboxes open. No official registry promotion or deployment.
