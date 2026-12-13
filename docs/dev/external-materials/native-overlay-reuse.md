# EXT-03B/04B — native overlay reuse audit

Baseline: d287766c479daf1f6640efa9da4dd9e473aece58. Do not port another implementation of an already registered purpose merely to increase EXT totals.

| Existing requirement | Registered purpose | Evidence status at baseline |
|---|---|---|
| Collapsible Sidebar | purpose:navigation.collapsible-sidebar | catalog-visible |
| Navigation Drawer | purpose:navigation.drawer | catalog-visible |
| Command Menu | purpose:navigation.command-menu | catalog-visible |
| Context Menu | purpose:navigation.context-menu | catalog-visible |
| Drawer | purpose:overlay.drawer | catalog-visible |
| Popover | purpose:overlay.popover | catalog-visible |
| Dropdown Menu | purpose:overlay.dropdown-menu | catalog-visible |
| Contextual Help | purpose:overlay.contextual-help | catalog-visible |
| Input Group | purpose:form.group | catalog-visible |

The renderers already exist in ehi.mjs/form.mjs. Existing platform-ehi-contract and platform-ehi-interaction tests cover individual semantics, focus, mobile geometry and page integration. Existing EHI_RUNTIME is shared across families; the new fixtures do not copy external implementations or change legacy output.

Two combined purpose-assembly fixtures: navigation workspace (4 native materials), overlay/form workspace (5). Four Core deterministic fixtures and eight browser scenarios across light/dark and 390/1280 widths. Cross-family mutual dismissal, persistent sidebar, modal scroll release, focus restoration and input retention. The source-level inventory is confirmed; the new scenarios are not yet executed. These fixtures are not full domain pages or production promotion evidence. No coverage manifest status changes; review exact SHA browser results, cross-page/domain integration, a11y and existing coverage criteria before promotion.

No new external preset count: still 26 on successor candidate. Verify #55 at a747a26e passed all jobs; Web layout quality passed, web integration pending at observation. Start successor PR with base candidate/ext-intake-20261213 to allow independent exact-head validation without cancelling #55. Do not merge a stacked PR into an unverified base; after base integration, retarget/reconcile and verify the actual main candidate.

### CI correction

#56 Verify 49086581294, static-browser general job 150993284819: all eight combined scenarios timed out on pointer activation of a trigger covered by the previous nonmodal floating panel (Popover or command menu). This is not evidence that the underlying closeOthers state transition failed. Exercise native keyboard activation of the next trigger instead, retain every dismissal, focus restoration, scroll-lock and input-preservation assertion, and bound action timeout to five seconds. No forced click or production behavior change. Existing individual pointer/outside-dismissal tests remain unchanged. Rerun required; pointer geometry for covered underlying triggers is not claimed verified by these scenarios.
