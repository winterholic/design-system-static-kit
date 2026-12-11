# Redesign performance measurement candidate

Before: `ada459ef7cf87116679274adc29b9820a85054b5` (last pre-redesign Web success 48494607905; Verify did not pass, so this is a Web comparison checkpoint only).
After: `b43c47041f8d867804c2cf488467bf56203d9a9c` (consolidated candidate; full CI pending).
Harness branch: `candidate/redesign-perf-20261211`. Exact product SHAs are checked out separately, so adding diagnostics does not cancel the integration candidate's CI or alter either measured build.

- Three fresh browser contexts at 390/1280px, same runner and production server, common palette ocean-cool → standard → dark → history back; record full palette-to-preview cost, not a browse-only stage as equivalent to a completed preview.
- Gallery detail/back, Studio swap/device/context, ERP shell interaction, palette filter.
- Mobile CPU 4x stress measures up/down scroll and actual range on gallery, palette inventory, Studio and chart catalog.
- Retain existing counters, resource timings, network drain, renderer work and raw JSON receipts. Missing or failed samples are not improvement claims.
- This is a measurement-only branch. Do not merge it into main or claim a performance improvement before the workflow evidence is reviewed. The WebKit/iPhone acceptance remains separate.
