# Performance interaction follow-up summary

Actions run: 46540668151 (attempt 1)
Baseline SHA: 343c1a795c120cc8ce21c460e8b61646e0815b0a
Current SHA: 88c06fd7ce760b6d343c5a22ae0edf808badb3f3
Vercel sample SHA / Build ID: 88c06fd7ce760b6d343c5a22ae0edf808badb3f3 / 3c7eea1e2b512fc95777116adbc95ad7
Vercel alias stable during run: true
Node: v22.23.5
Runner: GitHub Actions ubuntu-latest

## Coverage

### baseline — 343c1a795c120cc8ce21c460e8b61646e0815b0a / IX4jZW7aqpcHy6Po7hqvZ

Node v22.23.5; Playwright Chromium 156.0.8078.4; viewports 390x844, 1280x800; 3 repeats per interaction and viewport.

| Interaction | Success | Failed | Unsupported | Median successful duration |
|---|---:|---:|---:|---:|
| samePageRevisit | 6/6 | 0/6 | 0/6 | 91.4 ms |
| fastTabSwitching | 0/6 | 0/6 | 6/6 | — ms |
| search | 0/6 | 0/6 | 6/6 | — ms |
| componentDetailNavigation | 6/6 | 0/6 | 0/6 | 627.4 ms |
| paletteChanges | 0/6 | 0/6 | 6/6 | — ms |
| typographyComparison | 0/6 | 0/6 | 6/6 | — ms |

### current — 88c06fd7ce760b6d343c5a22ae0edf808badb3f3 / 78b7579f66b8f5ecfd37f9fc1a9ff1c1

Node v22.23.5; Playwright Chromium 156.0.8078.4; viewports 390x844, 1280x800; 3 repeats per interaction and viewport.

| Interaction | Success | Failed | Unsupported | Median successful duration |
|---|---:|---:|---:|---:|
| samePageRevisit | 6/6 | 0/6 | 0/6 | 79.5 ms |
| fastTabSwitching | 6/6 | 0/6 | 0/6 | 394.15 ms |
| search | 6/6 | 0/6 | 0/6 | 68.15 ms |
| componentDetailNavigation | 6/6 | 0/6 | 0/6 | 260.55 ms |
| paletteChanges | 6/6 | 0/6 | 0/6 | 1700.4 ms |
| typographyComparison | 6/6 | 0/6 | 0/6 | 233.85 ms |

### vercel — 88c06fd7ce760b6d343c5a22ae0edf808badb3f3 / vercel-version-endpoint-per-run

Node v22.23.5; Playwright Chromium 156.0.8078.4; viewports 390x844, 1280x800; 3 repeats per interaction and viewport.

| Interaction | Success | Failed | Unsupported | Median successful duration |
|---|---:|---:|---:|---:|
| samePageRevisit | 6/6 | 0/6 | 0/6 | 114.4 ms |
| fastTabSwitching | 6/6 | 0/6 | 0/6 | 734.05 ms |
| search | 6/6 | 0/6 | 0/6 | 104.95 ms |
| componentDetailNavigation | 6/6 | 0/6 | 0/6 | 335.75 ms |
| paletteChanges | 6/6 | 0/6 | 0/6 | 2434.05 ms |
| typographyComparison | 6/6 | 0/6 | 0/6 | 286.9 ms |

## Comparison and limits

The summary compares baseline and current Linux production builds under the same Actions runner. It also lists Vercel measurements separately, with that run’s `/api/version` SHA and Build ID. If the alias or per-run identity changed, do not pool those Vercel rows. Unsupported older-version features and failed interactions remain in the raw records and are excluded from success-only medians.

Initial page-load, repeated-scroll, and Studio continuous-edit measurements were not repeated here; retain their prior report scope.

Raw JSON SHA-256:

- evidence/raw/baseline-linux-interactions.json: 7491f90ab3ee7b6bcfddd99d0329b8f7f65fd87db11b57a54e534745fb34f596
- evidence/raw/current-linux-interactions.json: 895d2575162e66abbab406cdc34826417a15eca7606923f58e5bdc698dc4e89f
- evidence/raw/current-vercel-interactions.json: 360a3082653a3178782570e0446b7354feabddd4d26698c8bb6c476f06d25921
