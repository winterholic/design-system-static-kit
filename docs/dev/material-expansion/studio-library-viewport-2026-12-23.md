# Studio library viewport and export workflow · 2026-12-23

The selected specimen previously used a fixed 1280px live document at every device width. On a narrow Studio viewport this scaled the desktop rather than exercising the mobile layout. The library also only offered downloads, with the display-mode switch located in the board tray.

- Add a local 1280/390 viewport selector on the existing single sandboxed iframe; no server route, request parameters, cache key, or export bytes change on width changes.
- Cap the visual preview width to the selected device; retain the live document and edits when resizing and scrolling.
- Put the version/mode, mode switch, full-size HTML link, exact HTML/replay/manifest export links, and the original-versus-local-draft boundary next to the preview.
- Preserve library filters, board selection and replay contracts. Width is transient presentation state; a new page navigation may reset it to 1280.
- Browser regression checks DOM identity, waveform position, no specimen/RSC requests on width switches, exact export URLs and replay parity. This does not establish measured latency savings, mobile hardware performance or all-domain usability approval.
