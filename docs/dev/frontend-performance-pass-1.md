# Frontend performance pass 1 (2026-12-06)

Scope: warm catalog navigation and repeated Studio recommendation work. The original Core verdicts, request shape, URLs, preview/export bytes and validation rules remain unchanged.

- Cache successful deterministic registered catalog reads with a bounded process-local LRU (1024 entries, 24 MiB estimated values). Cache identity includes method and complete arguments; errors are retried. Custom seeds and page content are excluded.
- Cache the narrow palette list projection by immutable catalog list identity. Incomplete loads are retried.
- Skip no-op repair probes for unset choices.
- Regression tests cover exact cache reuse, argument/method separation, error retry and eviction.

Existing `scripts/perf/measure.mjs` and browser performance tests should be used against the production build for before/after cold and warm measurements. No performance numbers are claimed before measurement. The next priority is generalized, viewport-prioritized option checks with explicit pending state, exact Core parity and browser regressions; this pass deliberately does not change synchronous selection semantics.

## Client follow-up

- Color mode changes use Next client navigation instead of a full document reload. Keep the current URL state and scroll position.
- Token export serialization runs only on explicit copy/download; token grouping and display are memoized and skipped outside the token tab.
- Studio option checks abort obsolete HTTP requests on scope changes/unmount. This does not imply cancellation of a synchronous Core computation already executing on the server.
- The existing browser tests remain in place; no performance measurement or test completion is claimed yet.
