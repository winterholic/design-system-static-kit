# EXT-13 — registered motion extension pilot (2026-12-14 KST)

Two native extension routes now have a real opt-in registered basis, available through the existing native study Core request and Studio structured editor. Set content.basis to "registered" for standalone transition-panel or tilt-card. Existing default content, output, catalog IDs and nested board behavior are preserved.

- transition-panel: actual purpose:navigation.tabs markup and existing tabs runtime own focus/selection. A finite CSS entry transition is the only added behavior. Reduced motion and hidden-page suppression.
- tilt-card: actual purpose:card.feature in its landing context. Explicit toggle, pointer-only bounded ±6° transform, no continuous RAF, reset on pointer exit/cancel, blur, preference or visibility change and page hide. Native controls and content remain readable without motion.

This is an isolated study extension, not production registry promotion or support for arbitrary Blueprint CSS. The standalone-only basis is deliberately rejected by nested board fragments until scoping/interaction validation is added. Native implementation does not import vendor files. Same canonical content replay through existing channel, no public top-level schema changes.

Four Core mode cases, fail-closed cases, 16 browser combinations and two Studio editor tests added. Static src mirror matches the official build copy mapping. Exact Node/Chromium/Web/generated CI pending. No human visual approval or production performance claim. Other 21 extend routes remain open.

CI correction: run 49169191916 rejected the landing card because tech-erp is dashboard-only; choose registered mkt-launch for landing, retaining tech-erp for tabs. Run 49169191918 failed both new Studio applies in the shared default-budget lane; include both in the existing isolated native-editor lane (same production budget 120), and assert actual REST response status/body before preview state. Native performance run 49169191917 had a creative-lane Chromium dependency installation failure (exit 100), not a measurement verdict; re-run via corrected head. Full CI remains required.
