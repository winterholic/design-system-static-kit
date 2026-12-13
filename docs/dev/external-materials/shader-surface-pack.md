# EXT-08A — surface pack and shader intake gate

Paper Shaders @ 0b37965274993bdc37217cdb70bbbed6360a3b40. Root Apache-2.0 LICENSE blob 261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64; NOTICE blob 6bb1b73ec7aef447ad4777c70d9e6609bace6f6c (Paper Shaders credit and site). Existing index inventory 30 module entrypoints; initial source review:

| Entry | Blob | Runtime/source closure to resolve | Decision |
|---|---|---|---|
| waves | f2a32dcfea8c98656444ca30aa9b796adcc2f8da | declarePI, sizing types, mount/render contract | contract-pending |
| dot-grid | 3f28c62ba7570e0c04458f72a1cc5714e01dd30a | declarePI, simplexNoise, sizing, noise provenance | contract-pending |
| mesh-gradient | d693ee35aa63837c555f044973724b3d287ebcaa | declarePI, rotation2, proceduralHash21, mount | contract-pending |
| spiral | c04ac3e48df62a382767653930a682f1744416ff | simplexNoise, declarePI, colorBandingFix, mount | contract-pending |

All four observed files imported helpers; complete dependency/asset rights and runtime bounds not yet established. No Paper source bytes copied into the kit or shader code adapted in this pack. Current WBS/ADR 0012 internal/MIT production allowlist is unchanged. Proposed next contract review must cover source/license/NOTICE/modification export, legacy bytes, shader context ownership, disposal, device/visibility limits and denied arbitrary GLSL. Do not claim full WebGL support.

Low-cost MIT alternatives in this pack: six actual Magic UI adaptations; hexagonal geometry is a pattern variant, not an extra generic component. Retro Grid is a static perspective SVG approximation, Noise Texture is a seeded static SVG filter, Progressive Blur is limited to decorative art (three bands), Light Rays static, Meteors opt-in finite one-group animation, Hexagon Pattern bounded SVG tile. No WebGL context, canvas, remote image/font/runtime, per-frame JS or user shader input. Static fallback remains readable. Source evidence + full MIT notice exported via existing Core. 32 candidate presets including preceding 26. Unit and browser tests added but not executed locally; exact candidate SHA CI pending. Real GPU runtime, FPS/heap measurement and visual approval remain open.
