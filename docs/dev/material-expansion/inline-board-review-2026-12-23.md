# Inline board review · 2026-12-23

The library already assembles and exports exact independent-document boards, but review required a new tab and item order only offered upward movement. Provide an explicit opt-in responsive-width iframe using the same canonical standalone route. Never load a board document until requested; collapsing retains local state for the same exact URL. A changed order, layout, mode or version discards the old document and requires opening the new board. Retain the sandbox and all existing Core/API/export contracts. Add adjacent down/up movement, jump links between review, catalog and tray, and clear limits on local edits and panel isolation.

Tests cover order/replay and actual rendered nested board documents, collapse retention, exact export bytes, and narrow outer page overflow. No new public material or single integrated domain page is claimed; actual CI and visual review remain pending.
