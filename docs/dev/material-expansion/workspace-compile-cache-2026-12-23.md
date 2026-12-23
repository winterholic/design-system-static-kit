# Shared workspace compile cache · 2026-12-23

Before: seven independent FIFO caches (up to 90 specialist entries total) plus a 24-entry, 8 MiB library cache shared by large boards and specimens. The same registered v1 input could be compiled independently in specialist and library flows. There was no combined specialist byte budget.

After: one module-scoped, byte-weighted LRU for canonical specimens (64 entries, 24 MiB serialized UTF-8), plus independent board LRU (12 entries, 8 MiB). All seven specialist adapters project the original service value from the exact v1 catalog response; library and exports use the same cache entry when in the same module instance. No raw user inputs, failure caching, new dependency, public contract change or persistent storage. Mode and version remain separate, board keys retain item order and layout.

Unit regression: 7 groups × 2 modes compare the complete original specialist result and canonical specimen result; exactly 14 counted builds for 28 entry-point reads. Tests also cover version separation, board order/layout, board eviction isolation, LRU recency, byte budget, oversized entries and failures.

Limits: separate processes/serverless isolates or independently bundled module instances do not share memory. Board compilation still uses the public Core board service, which assembles its own children on a miss; no duplicate implementation of Core composition. Counters measure service calls, not individual Blueprint compilations. The byte budget is serialized size, not measured heap. Actual wall-clock latency and production cache hit rates require runtime evidence.
