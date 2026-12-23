# Relation evaluation cache scope · 2026-12-23

Existing evaluation keys serialized the whole axes object, which can be a Blueprint with content and tree fields. Only context, mode/density, registered page axis IDs, selected materials/families and style IDs actually enter the graph. Project to those exact dependencies, keep the existing per-environment 4096-entry bound and clone-on-read behavior. No new cross-request content cache. Within a single evaluation, identical sorted material sets share a graph result; preserve original group order and final diagnostic deduplication.

Regression coverage: content-only edits retain one graph evaluation, real context/mode/density/material/style changes miss, returned diagnostics remain isolated, duplicate purpose/base material groups evaluate once. Existing frozen response hashes and generated site checks remain the output gate. This change reduces key size and potential repeat work; no production latency or heap measurement claimed.
