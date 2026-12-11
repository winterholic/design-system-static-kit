# Responsive renderer revision candidate (PR #8)

## Why

Web #422 measured SaaS and mobile pass, six of seven composite cases; the public shell scan had zero unexempted errors/warnings at 5,376 measurements. Verify #442 failed context-unspecified byte parity (SaaS 265384 → 265660), platform preview parity, generated site and material coverage. Do not rebaseline the old outputs.

## Candidate contract

Optional closed enum `renderRevision: "responsive-1"` on assembly input. Persist the selection in `blueprint.materials.renderRevision`. The renderer emits the measured CSS corrections only for that explicit revision. Omission preserves the previously accepted renderer. Invalid values must be rejected at both boundaries. No freeform CSS, implicit migration, default changes, or request substitution. Existing preview cache keys include the request, so explicit revision requests are distinct. The composite audit now exercises the explicitly revised SaaS/mobile paths with the same fixtures and unchanged thresholds; the existing unversioned hash tests remain unchanged. The legacy chat proxy still fails.

This is a candidate extension, not a published API change. Before promotion: reconcile the public API/schema/ADR versioning policy (avoid globally changing the legacy generator version string), integrate latest main and #7, regenerate site/docs with the real build, run all CI, and explicitly plan opt-in adoption across Studio/CLI/REST/MCP with replay parity. No user-facing defaults have changed; no old Blueprint has been migrated. The current connector environment cannot run the repository build or commit freshly generated output. No generated files or expected hashes have been manually modified.
