# EXT-12A — first native + external single-document recipes

The prior workspace board used isolated documents. These four recipes render actual native purpose cards plus fixed external fragments in one DOM. They are not production workspaces or general-purpose placement schema; interactive state is local to each fragment, not shared business logic.

| Domain | Recipe | External materials |
|---|---|---|
| D04 | developer-review | code-comparison, terminal, dock |
| D06 | agent-review | glyph-matrix, animated-list, animated-circular-progress-bar |
| D13 | operations-review | animated-beam, typeahead-listbox, code-comparison |
| D11 | design-review | lens, icon-cloud, retro-grid |

Two KPI cards use domain-specific synthetic values. 12 placements, 11 unique candidates; code comparison reused twice. Single native assemble call, at most three external fragments, no iframe within exported document, no custom domain payload. Existing external source evidence and MIT notices retained. API returns composition record, base manifest scope explicitly native-only. No arbitrary CSS/JS/HTML. Legacy single-study output unchanged.

New tests require deterministic replay, distinct document IDs, source count, native/external presence, no nested frames, keyboard controls, cross-fragment coexistence and mobile/desktop screenshots. New Web test checks selected-only preview and exact Core export/replay. Not executed locally. X5 still open: these are initial task-oriented synthetic candidates, not two fully reviewed real domain applications per material. X7 human review/performance and X8 formal registry/production promotion remain open.
