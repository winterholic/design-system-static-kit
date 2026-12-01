# Performance interaction follow-up — 2026-12-01

## Run identity and method

- Final Linux Actions run: [46540668151](https://github.com/winterholic/design-system-static-kit/actions/runs/46540668151), workflow revision `fc491a78688b2455a5cb7af57e39049198c93e62`, `interaction-followup` succeeded. The broad baseline job was skipped by `mode=interactions`.
- Baseline: SHA `343c1a795c120cc8ce21c460e8b61646e0815b0a`, Linux production Build ID `IX4jZW7aqpcHy6Po7hqvZ`.
- Current Linux production build: SHA `88c06fd7ce760b6d343c5a22ae0edf808badb3f3`, Build ID `78b7579f66b8f5ecfd37f9fc1a9ff1c1`.
- Public Vercel alias: SHA `88c06fd7ce760b6d343c5a22ae0edf808badb3f3`, Build ID `3c7eea1e2b512fc95777116adbc95ad7`. `/api/version` before, during, and after remained on this SHA and Build ID.
- Runner: GitHub Actions `ubuntu-latest`; Node `v22.23.5`; Playwright Chromium `156.0.8078.4`.
- Every environment has 36 raw rows: six interactions × two viewports (`390x844`, `1280x800`) × three repetitions. The current Linux build and Vercel each have 36/36 successful scenarios and zero failures. Baseline has 12/36 supported scenarios, all successful; its other 24 rows are explicit unsupported results, not dropped samples.
- The reported scenario median is over six scenario totals (both viewports × three repetitions). For multi-step scenarios, each click/transition latency is also recorded in `details` in the raw JSON. Vercel is a separate deployment/environment sample and is not pooled with local build results.

## Results

Median scenario duration in milliseconds. A baseline dash means the baseline UI did not expose that operation; reasons and route evidence follow the table.

| Interaction | Baseline Linux | Current Linux | Vercel alias | Successful scenarios per environment |
|---|---:|---:|---:|---|
| Same-page revisit, paired with first visit in the same browser context | 91.4 | 79.5 | 114.4 | 6/6, 6/6, 6/6 |
| Rapid tab alternation, six tab changes | — | 394.15 | 734.05 | 0/6, 6/6, 6/6 |
| Components search for `hero` | — | 68.15 | 104.95 | 0/6, 6/6, 6/6 |
| Three component detail hops (`hero`, `select-control`, `data-table`) | 627.4 | 260.55 | 335.75 | 6/6, 6/6, 6/6 |
| Six consecutive palette selections | — | 1,700.4 | 2,434.05 | 0/6, 6/6, 6/6 |
| Typography comparison content switch | — | 233.85 | 286.9 | 0/6, 6/6, 6/6 |

The comparison by viewport is in `evidence/performance-interaction-followup/final-run-46540668151/evidence/PERFORMANCE-INTERACTION-FOLLOWUP.summary.json`. Baseline versus current Linux medians were: revisit `72.3→72.0 ms` (390px), `94.6→84.1 ms` (1280px); detail navigation `498.8→255.6 ms` (390px), `780.6→265.5 ms` (1280px). The other four baseline deltas are not applicable because those interactions are absent from the baseline UI.

## Baseline support checks

- **Revisit:** supported. The baseline `/components` route returns a page heading and the same-context return through the visible global Components navigation succeeds.
- **Detail navigation:** supported. The baseline catalog exposes component cards and each detail has a Components breadcrumb. The baseline path is card → detail → breadcrumb → next card; the current UI uses its search results and detail links.
- **Rapid tabs:** unsupported in the baseline detail page: `/components/button-control` does not expose the `Tokens` tab used by the current component-detail tabs. Raw rows preserve this selector check.
- **Search:** unsupported in the baseline catalog: `/components` has no Components searchbox. The baseline source at `343c1a795` renders grouped component cards without a search form.
- **Palette switching:** unsupported in the baseline UI: `/materials/palettes?tab=library` has no `palette-list` cards. The baseline commit predates the current `ColorWorkbench` implementation.
- **Typography comparison:** unsupported in the baseline UI: comparison content controls are absent on `/materials/typography`; raw rows preserve the missing control result.

## Reproducibility and remaining scope

- The GitHub artifact is `performance-interaction-followup`, artifact ID `15435314571`, digest `sha256:f40e3d10a4945c8938adeb1f26f0fd7a9fbc3ca39e5791c866e8b1351df0f6f8`. The downloaded outer ZIP matched that digest and passed `unzip -t`.
- The evidence ZIP, three raw JSON files, version responses, build IDs, server logs, run summary, and hashes are preserved in `evidence/performance-interaction-followup/final-run-46540668151/`.
- Calibration artifacts for runs `46535643591`, `46538634909`, `46539545931`, and `46539809097` are retained separately. Their probe-assumption failures and intermediate classifications are not included in final medians.
- Initial page load, repeated scrolling, and Studio continuous editing remain covered only by the previous `PERFORMANCE-AFTER-REPORT.md`; this run measured only the six requested gaps. CLS remediation and release were not part of this task.
