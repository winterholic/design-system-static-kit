# Paired Core benchmark

Run from the candidate checkout:

```sh
node scripts/perf/core-compare.mjs --baseline ../baseline --candidate . --runs 7 --out tmp/core-comparison.json
```

Five actual page assembly cases (dashboard, multi-candidate dashboard dark, landing, docs, commerce dark). Both versions load independent module graphs on the same runner; execution order alternates. The first paired sample is kept separately; seven repeat measurements report median, p95, min and samples. The entire service response including standalone/Blueprint is hashed outside the timing and must match exactly. A failed case or changed response fails the comparison rather than producing misleading speedup. No hard wall-time gate: shared runner timing is noisy. The report records actual revisions, Node and CPU. This is a warm exact-request Core benchmark, not a cold process, end-to-end browser benchmark, or production latency claim.

The existing browser performance script remains separate. The PR workflow runs only on targeted source/benchmark paths, or manually. Manual runs default to the pre-optimization revision; PR comparisons use the event base revision.
