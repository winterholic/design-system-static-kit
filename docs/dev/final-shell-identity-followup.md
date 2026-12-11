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
