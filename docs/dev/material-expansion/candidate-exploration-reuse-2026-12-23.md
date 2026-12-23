# Request-local candidate exploration reuse · 2026-12-23

Candidate exploration previously constructed slot metadata and ran the same purpose-family compatibility check for every palette × set × type combination (beam upper bound 4 × 3 × 3 = 36). A refused family could be checked again to collect diagnostics, and the ranked filter repeated the verdict. Several slots can also share identical ordered family recommendation anchors. State-pattern recommendations can repeat for the same page context.

- Hoist slot metadata and explicit family selection out of the beam loops.
- Memoize exact family/component fit checks for the lifetime of one slot in one exploration. Preserve lazy short circuit, and compute all original diagnostic reasons on demand. Do not cache caller content across requests.
- Reuse family recommendations only for byte-identical ordered anchors with the fixed request context; replay blocked entries per slot to preserve evidence ordering. Reuse style recommendations by kind within one page plan.
- In graph evaluation use a membership Set and resolve each material kind once per evaluation instead of repeatedly scanning arrays and querying the registry per pair. Keep pair order and diagnostics intact.
- Add a call-count regression covering repeated probes, refusal reasons, content isolation, and incompatible base members. Existing frozen response hashes and generated-site checks remain unchanged.

No beam limit, candidate score, ranking rule, compatibility gate, public contract, or output schema is changed. Call-count reduction is a structural target, not a measured wall-clock speedup. Actual CI parity and production profiling remain necessary.
