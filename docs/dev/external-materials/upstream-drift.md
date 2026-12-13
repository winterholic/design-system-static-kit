# EXT-14A — read-only upstream drift review

2026-12-13 KST. Pinned intake and isolated study rights only: 10 sources, 58 unique tracked upstream paths, including root/scoped LICENSE, NOTICE where recorded, package/other rights evidence and exact source files. The blocked source remains blocked. Unreviewed leads are excluded.

```sh
node scripts/external-materials/check-upstream-drift.mjs --plan
node scripts/external-materials/check-upstream-drift.mjs --collect > /tmp/upstream-review.json
node scripts/external-materials/check-upstream-drift.mjs --snapshot /tmp/upstream-review.json
node --test tests/external-upstream-drift.test.mjs
```

The explicit collector queries the public GitHub API with GET only, resolves the current default branch commit once, and reads its immutable recursive tree. Optional GITHUB_TOKEN is used only against api.github.com; redirects are disallowed. Truncated trees, fetch failures and invalid responses are unavailable, never proof of removal. Regular file blobs are compared against pins; symlinks and other types are not accepted as matching files. Output is JSON to stdout; no source content download, vendoring, pin changes, registry updates, or automatic authorization. Exit 0 means no observed drift, 2 means review required, 1 means invalid input or contradictory evidence.

Revision-only drift is distinct from source changes or tracked rights/package evidence changes. A changed or missing tracked license requires manual review. Same pinned commit with different bytes is rejected. New licenses/NOTICE files outside tracked paths, vulnerabilities, transitive dependency changes, release/tag policy, and full rights closure are not established by this report. This is not a license or vulnerability scanner. Snapshot authenticity depends on acquisition; offline schema validation is not network authentication.

Connector executed the exact pure comparison implementation against the real manifests with a synthetic pinned snapshot and eight mutations. This is not a live upstream observation. Repository Node tests, collector mocks and exact-head CI remain pending. No new scheduled job, automatic update, or production promotion.
