# Performance interaction follow-up — 2026-12-01

## Run identity and method

- Final Linux Actions run: [46540668151](https://github.com/winterholic/design-system-static-kit/actions/runs/46540668151), workflow revision `fc491a78688b2455a5cb7af57e39049198c93e62`, `interaction-followup` succeeded. The broad baseline job was skipped by `mode=interactions`.
- Baseline: SHA `343c1a795c120cc8ce21c460e8b61646e0815b0a`, Linux production Build ID `IX4jZW7aqpcHy6Po7hqvZ`.
- Current Linux production build: SHA `88c06fd7ce760b6d343c5a22ae0edf808badb3f3`, Build ID `78b7579f66b8f5ecfd37f9fc1a9ff1c1`.
- Public Vercel alias: SHA `88c06fd7ce760b6d343c5a22ae0edf808badb3f3`, Build ID `3c7eea1e2b512fc95777116adbc95ad7`. `/api/version` before, during, and after remained on this SHA and Build ID.
- Runner: GitHub Actions `ubuntu-latest`; Node `v22.23.5`; Playwright Chromium `156.0.8078.4`.
- Every environment has 36 raw rows: six interactions × two viewports (`390x844`, `1280x800`) × three repetitions. The current Linux build and Vercel each have 36/36 successful scenarios and zero failures. The original baseline probe recorded 12 successes and 24 selector-based unsupported results. The supplemental run below covers the two legacy materials paths.
- A targeted legacy-only run was added after reviewing the baseline source: [46544888575](https://github.com/winterholic/design-system-static-kit/actions/runs/46544888575), workflow revision `1914735e5bed183ad5fc1c42913d65f5588219d9`.
- It rebuilt baseline SHA `343c1a795c120cc8ce21c460e8b61646e0815b0a` on `ubuntu-latest`. Build ID was `ZcOG9DYlYrL-SG7em39oh`; the runner used Node `v22.23.5` and Playwright Chromium `156.0.8078.4`. The run measured only the legacy palette and typography paths, with 6/6 successful rows for each.
- The reported scenario median is over six scenario totals (both viewports × three repetitions). For multi-step scenarios, each click/transition latency is also recorded in `details` in the raw JSON. Vercel is a separate deployment/environment sample and is not pooled with local build results.

## Results

Median scenario duration in milliseconds. The baseline column preserves the original current-selector probe outcome from run `46540668151`.
A dash or unsupported row is not proof that a different legacy interaction is absent. The targeted legacy paths are measured separately below.

| Interaction | Baseline Linux | Current Linux | Vercel alias | Successful scenarios per environment |
|---|---:|---:|---:|---|
| Same-page revisit, paired with first visit in the same browser context | 91.4 | 79.5 | 114.4 | 6/6, 6/6, 6/6 |
| Rapid tab alternation, six tab changes | — | 394.15 | 734.05 | 0/6, 6/6, 6/6 |
| Components search for `hero` | — | 68.15 | 104.95 | 0/6, 6/6, 6/6 |
| Three component detail hops (`hero`, `select-control`, `data-table`) | 627.4 | 260.55 | 335.75 | 6/6, 6/6, 6/6 |
| Six consecutive palette selections | — | 1,700.4 | 2,434.05 | 0/6, 6/6, 6/6 |
| Typography comparison content switch | — | 233.85 | 286.9 | 0/6, 6/6, 6/6 |

The comparison by viewport is in `evidence/performance-interaction-followup/final-run-46540668151/evidence/PERFORMANCE-INTERACTION-FOLLOWUP.summary.json`. Baseline versus current Linux medians were: revisit `72.3→72.0 ms` (390px), `94.6→84.1 ms` (1280px); detail navigation `498.8→255.6 ms` (390px), `780.6→265.5 ms` (1280px). The baseline probe could not match the current tab and search controls. The legacy palette and typography paths below have different action sequences, so they have separate timings.

## Baseline support checks

- **Revisit:** supported. The baseline `/components` route returns a page heading and the same-context return through the visible global Components navigation succeeds.
- **Detail navigation:** supported. The baseline catalog exposes component cards and each detail has a Components breadcrumb. The baseline path is card → detail → breadcrumb → next card; the current UI uses its search results and detail links.
- **Rapid tabs:** unsupported in the baseline detail page: `/components/button-control` does not expose the `Tokens` tab used by the current component-detail tabs. Raw rows preserve this selector check.
- **Search:** unsupported in the baseline catalog: `/components` has no Components searchbox. The baseline source at `343c1a795` renders grouped component cards without a search form.
- **Palette legacy path:** supported. At `/materials/palettes`, the baseline exposes a list named `팔레트 목록` with nine linked cards. The browser selected `클레이 어스` → `더스크 바이올렛` and followed its href to `/materials/palettes/dusk-violet`. It observed the active `팔레트` navigation link and six rendered subtoken comparison sets. All six repetitions succeeded across both viewports. The earlier `palette-list` probe looked for the current workbench selector, so it misclassified this legacy route as unsupported.
- **Typography legacy path:** supported. `/materials/typography` rendered `TypeCompare`, its `샘플` group, and system chips. The browser selected `대시보드 샘플` and added `테크 서체 × ERP 역할`. It observed the active sample/system links and four comparison rows. The result rows contained iframe elements for `work-console` and `tech-erp`. The probe recorded their URLs and titles. `doc-essay` and `mkt-launch` showed context-incompatibility messages. All six repetitions succeeded across both viewports. The earlier `비교할 콘텐츠` probe expected a current-only scenario control and did not test these baseline controls.
- **Original selector-mismatch classification:** the 24 unsupported rows in run `46540668151` remain unchanged as historical raw output. For palette and typography, those rows record that the old harness did not find its current-specific selectors. They do not establish that the legacy features were unavailable; the targeted run rendered both controls and results.

## Legacy paths and current actions

These actions have different definitions, so their timings are reported separately. No delta or percentage comparison is valid.

| Path | Action measured | Baseline Linux 390×844 | Baseline Linux 1280×800 | Success |
|---|---|---:|---:|---:|
| Legacy palette list → detail | Open a different palette card and verify its detail comparison | 185.3 ms | 219.8 ms | 6/6 |
| Legacy typography sample + system | Change to dashboard sample, then add `tech-erp`. Verify the active controls and comparison rows. | 396.1 ms | 328.7 ms | 6/6 |

The current UI actions from the unchanged run `46540668151` remain separate:

| Current action | Current Linux 390×844 / 1280×800 | Vercel 390×844 / 1280×800 | Why it is not a direct comparison |
|---|---:|---:|---|
| Six consecutive palette selections in the workbench | 1,583.9 / 1,741.5 ms | 2,515.5 / 2,418.0 ms | Six in-workbench selections versus one legacy list-to-detail navigation and comparison render |
| Typography scenario/content switch | 181.6 / 240.0 ms | 148.0 / 425.8 ms | One current scenario change versus two legacy transitions: sample selection plus system selection |

The current values above are viewport medians recomputed from the already preserved 46540668151 raw rows; they were not rerun. The original six-scenario aggregate medians (Linux/Vercel) remain 1,700.4/2,434.05 ms for palette selections and 233.85/286.9 ms for typography.
Search and rapid-tab probes remain unsupported in the original baseline run; this follow-up did not add legacy measurements for them.

## Reproducibility and remaining scope

- The GitHub artifact is `performance-interaction-followup`, artifact ID `15435314571`, digest `sha256:f40e3d10a4945c8938adeb1f26f0fd7a9fbc3ca39e5791c866e8b1351df0f6f8`. The downloaded outer ZIP matched that digest and passed `unzip -t`.
- The supplemental artifact is `performance-legacy-materials-followup`, artifact ID `15437389875`, digest `sha256:8d655cafe68a6a203675dd09c46ef8f0231f0e6a195f4011690e70f890b4cef9`.
- Its raw JSON, Build ID, server log, and raw SHA-256 are preserved in `evidence/performance-interaction-followup/legacy-materials-run-46544888575/`.
- Run `46543246739` was cancelled during dependency installation after its broad `measure` job matched the new mode. Actions records the baseline build/measurement steps as skipped. The workflow now limits that job to `mode=full`.
- In run `46544888575`, both existing measurement jobs were skipped and only the legacy-materials job ran. Harness iteration runs `46543404587`, `46544145141`, and `46544457305` are excluded because their initial assertions did not match the rendered legacy controls.
- The evidence ZIP, three raw JSON files, version responses, build IDs, server logs, run summary, and hashes are preserved in `evidence/performance-interaction-followup/final-run-46540668151/`.
- Calibration artifacts for runs `46535643591`, `46538634909`, `46539545931`, and `46539809097` are retained separately. Their probe-assumption failures and intermediate classifications are not included in final medians.
- Initial page load, repeated scrolling, and Studio continuous editing remain covered only by the previous `PERFORMANCE-AFTER-REPORT.md`; this run measured only the six requested gaps. CLS remediation and release were not part of this task.
