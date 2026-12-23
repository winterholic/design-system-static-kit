# Workspace task navigation · 2026-12-23

## Observed defects
- #122 actual 390px captures show the identical template chrome (워크스페이스, 새 프로젝트, 프로젝트, 일정, 설정, 내보내기) for unrelated seat, ledger, timeline and expression workspaces. These are not functioning domain actions.
- #122 general-3 artifact 17609172622: eight sortable log header controls per mode across four agent specimens measured 22.8px. The other six groups reported no short enabled controls in their mobile rows.

## Implementation
- Workspace catalog v2 only: use the registered group name and actual rendered inspector/log headings as in-document navigation. Each link points to an existing target, supports keyboard activation and moves focus. Remove the misleading template action row and generic footer links; retain canonical title, description, KPI, actual task panels, local draft interactions and source data.
- Mobile log sorting controls target 44px minimum. Keep the existing sort runtime and aria-sort.
- V1 standalone and base Blueprint are untouched; v2 presentation bytes intentionally change. No new public IDs, dependencies, actual service actions or general page compiler changes.
- Regression: seven group representatives × two modes, panel links, keyboard focus, visible destination, mobile overflow and agent log sorting. Existing workspace audit covers 45 specimens; CI and fresh captures are required before approval.
