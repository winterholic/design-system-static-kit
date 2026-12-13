# EXT-06 — independent native motion studies

Four independent CSS/DOM candidates: text morph, text scramble, transition panel and tilt card. No external source or dependencies. Uses the same real native KPI assembly and strict canonical input/replay contract as native controls. No public registry/Studio/REST/MCP changes until candidate integration.

Text animation is decorative; stable live text, finite CSS animations, no timers or RAF. Text scramble uses deterministic six-frame symbols, not randomness. Tab panel uses native buttons with roving focus, aria-controls, selection and keyboard Home/End/arrows. Tilt is explicit opt-in, bounded to ±8 degrees, reset on pointer exit, reduced-motion or hidden state; no touch movement. All specimens retain readable content without animation. No performance or human quality certification.

`node scripts/external-materials/native-motion-study.mjs '{"version":1,"preset":"text-scramble","mode":"dark"}' > /tmp/motion.html`

Pure validation: four default requests accepted and seven invalid requests rejected. Eight Core replay fixtures and sixteen browser cases added; actual Node and Chromium not run in connector. Source mirror matches build mapping; full CI pending. Based on #60 exact head to preserve its running CI. Not an external rights approval or production promotion.
