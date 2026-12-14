# EXT-13 — reuse-first assembly evidence (2026-12-14 KST)

Five routing proposals now have executable existing-registry requests and paired isolated candidate outputs. No new public IDs, vendor imports, renderer changes or license promotion. The two task fixtures per target intentionally exercise existing semantics rather than claim visual equivalence.

| Candidate | Existing registered target | Task fixtures | Difference to retain |
|---|---|---|---|
| dot-pattern | background:brand-tint-dots | onboarding / product overview | Page tint/placement versus standalone decorative pattern |
| grid-pattern | background:blueprint-grid-lines | service health / inventory review | Page grid and additional lines versus isolated grid |
| noise-texture | background:noise-grain | release notes / help reference | Existing low-contrast CSS grain versus candidate texture |
| animated-circular-progress-bar | purpose:feedback.circular-progress | upload / sync progress | Existing accessible progress is static; demo slider and animation are not equivalent |
| typeahead-listbox | base-component:select-control | region / service selection | Local substring search and explicit selection versus cyclic prefix typeahead |

Background requests use actual page assembly and Blueprint recompile; progress uses the existing purpose assembly; select uses registered platform base assembly and its existing control runtime in an audit-only standalone wrapper. The latter is not a public full-page export. External candidate uses its default specimen, so comparisons are not pixel-identical or identical-content experiments. Human review, rights, production integration and any missing bounded behavior remain separate.

Run:
```sh
node --test tests/external-reuse-first.test.mjs
node scripts/external-materials/export-reuse-first.mjs .qa/reuse-first
npm run test:browser -- --grep 'reuse-first '
```

20 planned deterministic Core cases and 40 Chromium cases across two widths and two modes, paired screenshots, actual search/keyboard/value checks, overflow and no external requests. Exact CI pending; no local Chromium results. Output reports are not committed generated site assets. Reuse first; do not add a duplicate public component merely because isolated preset differs in appearance.

CI correction: first Verify exposed an audit mismatch between fragment HTML and full standalone HTML. Compare the full `standalone` output with `compileBlueprint(...).value.html` and export that full document, retaining exact CSS equality. Initial run: 49168911308; corrected head still requires CI.
