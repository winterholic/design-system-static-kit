# Web product UX redesign — phase 1

2026-12-06. The product direction is an exhibition and reference for deterministic design materials, not a uniform product-card catalog. Keep Core, compiler output, public IDs, URLs and validation rules unchanged.

## Implemented in this package
- Components navigation: 17 existing categories, grouped into basic UI, data/content, screen composition and service patterns, plus all. Desktop side navigation; mobile grouped horizontal scrolling. Keyboard arrows/Home/End move focus without loading categories; Enter/Space activates.
- Component exhibition: compact controls, wide data/layout/workflow previews, dedicated chart and mobile geometries. Use actual static SVGs without cropping; show unavailable reasons compactly instead of giant empty placeholders. Identify material kind separately from its usage category.
- Preserve search semantics, static chunk size, family choices, URL/back behavior and chart Studio links. No new dynamic compiler calls or iframe in the listing.
- Add unit and browser regression coverage without changing existing verification thresholds.

## Remaining (not complete)
1. Unify legacy and purpose detail navigation and actual render contracts: overview, variants, states, sizes, playground, tokens, code, accessibility, composition. Hide irrelevant tabs.
2. Type-specific real specimen matrices and interactive examples (not fabricated samples), including chart and full-width data tables. Confirm exported output matches the selection.
3. Consolidate Materials color workbench and clarify typography catalog/specimen/compare navigation.
4. Separate Explore browse/compare intent and unify Studio entry paths without breaking legacy URLs.
5. Home and overall visual coherence, real browser walkthrough and performance regressions.

This package changes the component list, not all of the above. CI/browser validation is required; no actual user acceptance or measured speedup is claimed.
