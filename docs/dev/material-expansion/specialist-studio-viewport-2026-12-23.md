# Specialist Studio viewport reuse · 2026-12-23

The seven specialist pages previously used a Next navigation for a presentation-only width selection. Keep the exact request and sandboxed iframe while changing its width via native history and shared client controls; preset/mode changes still navigate and load a fresh exact document. Retain URL deep links, aria-current, modified-click behavior, current width on mode/preset links, data-selection contract, and unchanged exports. Cap mobile preview stage at 390px to avoid magnifying a mobile viewport on wide monitors.

Browser regression: all seven pages check iframe identity, exact URLs, no platform/RSC requests during device switches, and real mode navigation retaining width. Expression waveform additionally verifies retained local editing position across both widths. Existing specialist tests remain in place. No claim of measured speedup until browser evidence is available.
