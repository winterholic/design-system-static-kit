# Catalog payload and search projection · 2026-12-23

Existing lists already cap visible cards at 24 and use static previews. The color workbench still serialized all palette rows on token/custom routes where inventory is absent, and search pagination in Components repeated the whole static-index filter.

- Tokens, custom, and no-palette set view now carry count but no inventory records, without invoking the palette projection. Inventory routes retain all registered palette IDs and Core-provided filter fields; unused provenance is omitted only from list rows, not selected detail. Current selected palette and token/export contracts remain unchanged.
- Component indexed-search pagination keeps only the last filtered projection, keyed by immutable downloaded payload identity and exact query. Only 24 selected rows enter React result state. Query changes and new payloads invalidate the projection; category-only static chunks remain unchanged. Existing cross-category text search behavior is preserved.
- Added unit tests for lazy inventory loading and exact list projection, search equivalence and filtering call counts, plus browser navigation regression. No runtime latency or transport byte claim until measurement; structural inventory record reduction is count-to-zero on non-inventory tabs.
