# Final shell identity follow-up

## Observed failures

Verify #424 failed the automatic KPI identity test (the selector inspected a wrapper without an ID), context-unspecified 2.7 byte parity, and fixed preview parity. The underlying legacy automatic duplicate-ID defect is real: card identity lives on the inner article.

## Scope

This candidate limits newly allocated IDs to the new shell-bottom / shell-action placement contracts. Other previously accepted automatic 2.7 inputs retain their original rendering bytes. Explicit duplicate UIDs are still rejected. The new FAB + three KPI fixture inspects the actual article IDs, round trips the Blueprint and verifies deterministic output. This is a narrower fix than universal automatic ID allocation; **existing non-new-shell automatic duplicates remain open**, not waived or treated as resolved. A future versioned identity policy must address these without retroactively changing the pinned output.

## Promotion gates

- Re-run Verify, Web and route audit; preserve context-unspecified pinned hashes.
- Rebuild generated site/docs from source, inspect diff and fixed preview parity. Do not hand-edit generated artifacts.
- Integrate current main via normal merge and review overlapping #8 renderer changes before promotion.
- Retain the candidate as draft until all gates pass. No local generated build was available in this connector session.

## Verify #445 follow-up

Core, generated, material coverage, family browser and route audit passed. General static browser failed four tests: three sidebar-dashboard-tools cases (390/768/1280) with actual duplicate `card-kpi` IDs, and one combo pagination click from page 30 to 31 (cause not established; no retry or assertion relaxation). Extend identity allocation to all explicitly placed purpose shells (header/drawer/aside/bottom/action), not the default automatic-only rendering path. Add exact sidebar three-KPI article identity/replay checks. Preserve all existing composite browser assertions and pinned automatic response hashes. Existing automatic-only duplicates remain open. Generated source mirror/gallery must be regenerated or recovered from actual CI bytes before promotion. No local build or new browser result yet. PR #8 Verify #446 core and material coverage passed; its layout audit passed six of seven composite cases, with legacy chat alone failing. Separate candidate generation recovery committed 5d8e1b0b. Latest main 23931a87 Mobile WebKit #27 passed; other checks running.

## Verify #448 generated recovery

Core and material coverage passed, route audit #18 passed. Generated job 149676057361 differs only in gallery and renderer mirror. Replayed exact CI gallery diff with context/hunk counts checked: resulting blob c6643976c96db4bbe9f5e667065d69a6ad21b60e matches reported c664397. Renderer mirror uses identical source blob e7afc398daffd337f58b1a2f2699c17e3a0a3977. No pinned hashes or preview baselines changed. General/family browsers were still running at inspection; latest commit needs re-verification. Main Web #427 general 469/469, option matrix 30/30, public layout zero errors/warnings, Verify #447 and Mobile WebKit #27 green. Three standalone composite types remain failing on main; #8 candidate fixes two. Neither candidate promoted yet.
