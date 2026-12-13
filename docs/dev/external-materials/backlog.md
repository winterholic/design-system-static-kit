# EXT 실행 백로그 · 대형 수직 작업 단위

상위 [로드맵](README.md), [출처 조사 큐](sources.md). 기존 EXP/ WBS의 소유권과 게이트 유지. 각 작업의 완료는 코드·정식 조립·증거로 확인한다. 아래 체크는 모두 미착수 또는 조사 계획이며 문서 작성만으로 완료 처리하지 않는다.

| ID | 우선순위 / 선행 | 작업 묶음 | 완료 증거 |
|---|---|---|---|
| EXT-00 | P0 / 없음 | 기준 SHA 재현·기존 EXP와 갭 대조. 후보 100개 이상 조사 큐 확장, 소스별 공개 컴포넌트/behavior/effect 인벤토리 전수 열거. 라이선스 1차 분류와 기술 적합성 점수 | 기존 ID 대조 ledger, upstream SHA/path가 있는 후보 분모, 중복/보류/제외 수; 조사 누락 명시 |
| EXT-01 | P0 / 00 일부 | 공급망·권리 계약: SPDX allowlist ADR, source/material manifest schema, 파일/의존성/자산 기록, notice/attribution export, SBOM, 검사/격리/업데이트 설계 | 기존 internal/MIT 보존; Apache 등 실제 허용 범위 W5 결정, 변경/무권리/혼합 라이선스/누락 NOTICE/금지 경로 실패 fixture; ZIP·단일 HTML 등 검증 |
| EXT-02 | P0 / 00,01 | 공통 adapter/runtime·비용 기준선·첫 수직 PoC: MIT 모션 1개 + Apache 행동 또는 셰이더 1개(승인 후), 기존 UI 재사용 | Core+Studio+REST/MCP/CLI+export/replay, license notice, cleanup/SSR boundary/fallback, 전후 성능. 실패시 확장 중지·원인 해결 |
| EXT-03 | P0 / 02 | Behavior Pack: UI SDK/Zag/Radix 후보의 상태 머신·focus/selection/typeahead/roving focus/dialog/overlay·drag/resize·virtual scroll | 행동별 조립 계약, 접근성·키보드/cleanup, 기존 미검증 메뉴/테이블/레이아웃 및 실제 페이지 개선. 행동이 UI 스타일에 종속되지 않음 |
| EXT-04 | P1 / 02 | Form & Control Pack: 날짜·시간·색 선택, combobox, tag/chip, multi-select, file UI, command, range, 복합 입력 | 기존 207 요구와 겹치면 개선, 새로운 것만 등록. 오류/빈/disabled/긴 한국어/접근성 및 2개 과업 |
| EXT-05 | P1 / 02,03 | Layout & Workspace Pack: 패널/스플리터/도킹, 트리/캔버스/노드/다중 선택, 가상 목록·고급 테이블, 일정/간트 | 기존 전문 견본과 실제 범용 조립 연결. 가상화/키보드/큰 데이터/반례/스크롤 및 export |
| EXT-06 | P1 / 02 | Motion Pack: 상태 전환·모달·메뉴·텍스트/숫자 전환·모핑·스프링·순차 등장, 미세 상호작용 | Motion Primitives 등 권리 통과 재료, duration/easing/params/모션 중단·focus·reduced-motion |
| EXT-07 | P1 / 02,06 | Creative UI Pack: Fancy/Magic UI/Libraries.dev 등의 검증된 타이포·카드·버튼·커서·스크롤 효과 및 히어로/미디어 | 동일 내용의 실제 디자인 비교, 단순 색 변형 배제, 장식 없는 fallback, 기존 스타일 가족과 호환 |
| EXT-08 | P1 / 02 | Shader & Surface Pack: Paper Shaders/허용적 효과 소스, mesh/noise/dither/liquid/metal/gradient/pattern | Vanilla/WebGL 고정 모듈, 입력 범위, 프레임/메모리/Context lost/가시성/offscreen/정적 대체; 공개 API에 임의 GLSL 없음 |
| EXT-09 | P1 / 03,06,07 | AI Interface Pack: thinking/loading, stream 상태, tool/approval/trace, voice visualization(합성 데이터), avatar/생성 상태 | 기존 EXP-03 연계, 실제 모델/음성 데이터/비용 호출 없음. 별도 라이선스 모델·키트 금지. 오류·취소·무동작·정적 폴백 |
| EXT-10 | P1 / 02,03 | Data & Spatial Pack: 허용적 시각화/그래프/캔버스 후보, 분포·흐름·범위·피벗·공간 배치 | 입력 데이터→SVG/Canvas/표 접근성 정합, 합성 데이터, 실제 페이지·정확 replay; 외부 지도/네트워크 금지 |
| EXT-11 | P1 / 각 pack 병행 | Discovery Pack: 실제 Library 분류, 출처 필터, 목적/시각/행동·효과 검색, 비교 트레이, 토큰·비용·상태·라이선스 표시, Studio 전달 | 선택한 견본만 실행; 목록 대량 render 금지. 정식 조립과 reference-only 명확 구분. 사용자 export와 고지 동등 |
| EXT-12 | P1 / 첫 pack 이후 연속 | Domain integration: 기존 EXP 40개 과업의 실제 격차 우선, 전문 45 견본의 재사용 가능한 구조로 전환 | 기존 ID/페이지와 증거 연결, 정상/반례, 기존 31개 검증 gap 감소; EXP 완료 게이트 별도 |
| EXT-13 | P2 / 03~12 | Quality sweep & promotion: 미감/권리/성능/안전/채널 전수 상태 정리, 생성물 재현, 정확한 SHA CI, 운영 smoke | 고유 재료별 X0~X8 및 G0~G8 상태, 누락·거부·사람 리뷰 대기 공개, 이전 출력 유지 |
| EXT-14 | P2 / 01,13 | 지속 관리: 신규 출처 발굴·upstream 변경/취약점·license drift 검사(읽기 전용 report), 선택 도입/폐기 절차 | 변경 알림에서 자동 승인/배포하지 않음; pinned 업데이트와 rollback 시나리오 |

## 실행 순서 및 병렬화

EXT-00과 EXT-01의 자료 조사·계약 설계는 독립 파일로 병렬. W5의 라이선스/내보내기 계약과 EXT-02 통합 후보가 선행해야 대량 코드 도입. 이후 Behavior/Form/Workspace, Motion/Creative/AI, Shader, Data/Spatial의 4개 스트림을 가능한 한 독립 구현한다. 공용 index/service allowlist/Studio route/정식 생성물은 통합 담당만 변경. EXT-11/12는 각 pack에 붙여 수직 완결. 기존 EXP에서 구현한 코드를 새로 복제하지 않는다. 같은 문제가 여러 소스에서 발견되면 하나의 원형을 만들고 비교 후보/변형으로 연결한다.

첫 조사에서 유형별 실질 차이와 비용을 평가: 기존 기능과 격차 0~3, 실제 사용 범위 0~3, 독창성 0~3, 통합 난이도 0~3(차감), 예상 유지 비용 0~3(차감). 권리·보안은 점수로 상쇄 불가. 수량 목표로 차단 소스를 승격하지 않는다. 유사 후보도 권리와 기능이 더 좋은 대안을 선택할 수 있도록 기록한다.

## 체크리스트

- [ ] EXT-00 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-01 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-02 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-03 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-04 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-05 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-06 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-07 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-08 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-09 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-10 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-11 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-12 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-13 — 위 인수 조건과 exact SHA 증거 충족
- [ ] EXT-14 — 위 인수 조건과 exact SHA 증거 충족
- [ ] 사람의 대표 시각/접근성 리뷰 및 미해결 결정 분리
- [ ] 정식 레지스트리·Manifest·실제 배포 상태 대조 (출시 요청은 별도)

## 실행 ledger

| 단위 | 소스 SHA/권리 | 기존 갭·신규 고유 ID | X0–X8 / G0–G8 | 테스트·성능·사람 리뷰 | PR/merge SHA/배포 | 다음 |
|---|---|---|---|---|---|---|
| EXT-PLAN | 출처 후보 공개 문서의 예비 관측만 | 기준 main 기록, 신규 ID 없음 | 계획 | 실행 없음 | 계획 커밋 | EXT-00/01 |

개별 재료별 machine ledger를 EXT-01에서 schema로 확정한다. 각 대형 pack 완료 시 발견/권리 합격·차단/중복/도입/실제 렌더/공개 조립/verified/사람 리뷰 수를 보고한다. 테스트 통과한 작은 부분은 근거로 남기되 전체 pack 완료와 혼동하지 않는다.

작업자가 다음 단계 시작할 때 기준 main과 진행 중 후보를 먼저 확인하고 파일 충돌을 피한다. 검증 환경이 없으면 미검증으로 기록하고 CI에 검증을 요청한다. 기존 CI를 줄이거나 임의의 생성 파일·고정 해시 변경으로 통과시키지 않는다. 사용자에게 매 컴포넌트 승인 요청을 하지 않는다. 별도 권리/호환/권한/미감 결정은 분리하고 다른 안전한 묶음을 계속 작업한다.

## EXT-00A / EXT-01A — pinned discovery and fail-closed intake (2026-12-13)

[intake.json](intake.json) tracks 10 immutable root-license observations and 122 additional unreviewed discovery leads (132 total). Three actual package metadata observations; [inventory-first.json](inventory-first.json) records 70 UI SDK named export keys (excluding the root), eight Libraries.dev README package rows and two Paper examples. These are NOT approved materials or a complete behavior count. Libraries.dev prose/table count differs; do not infer the missing package. React Bits blocked; model/Pro scope excluded. No vendor code or dependencies added; existing platform allowlist unchanged. 

Read-only intake audit: `node scripts/external-materials/check.mjs`; regression `node --test tests/external-material-intake.test.mjs`. Pure function positive + seven negative assertions passed in the connector execution environment; repository Node and full CI pending. No claim of complete source review, full inventory, SPDX contract, export attribution, or pilot implementation. Next: expand pinned per-source manifests, source-file and dependency closure; design versioned export attribution before any Apache registration. Existing EXP and all completion checkboxes remain intact.

## EXT-00B / EXT-01B / EXT-02A — first scoped MIT adaptation (2026-12-13)

Pinned public Magic UI registry: 79 registry:ui records (not unique approved materials); Paper Shaders index: 30 shader-module exports. Updated [inventory-first.json](inventory-first.json). Reviewed Magic UI public border-beam file, root MIT license and nearest LICENSE/LICENSE.md probes (no local override found in apps/www/registry/magicui or ancestor directories probed). The upstream component imports React, Motion and cn; the isolated CSS adaptation removes these rather than bundling them. Original exact bytes and license are preserved in third_party/magic-ui/56da040f33c58a697d7c39bff9ea1d5eb50646d3/. [Scoped evidence](pilot-border-beam.json) is not a platform allowlist or blanket source approval. It binds the exact source, revision, local paths, Git blob hashes and empty runtime dependency/asset closure; fail-closed before rendering. No other source files are authorized by this check. 

First real deterministic standalone candidate: `node scripts/external-materials/render-pilot.mjs '{"mode":"dark","duration":5}' > /tmp/beam.html`. Strict bounded parameters, no arbitrary CSS or HTML, explicit animation preview limited to three cycles, reduced-motion fallback, escaped label, source and full MIT notice embedded. It is an isolated specimen, not Core/Studio/REST/MCP/CLI kit registration or approved visual quality. Tests: `node --test tests/external-material-pilot.test.mjs`, `npm run test:browser -- --grep 'isolated MIT border beam'`; exact SHA CI pending. Browser captures, performance baseline, offscreen handling, existing purpose-component reuse/real page slots and cross-channel export are still required. No Apache source vendored; UI SDK text-match/fuzzy depends on other files and locale handling; Libraries.dev BorderBeam has React/pulse/dither closure, so it is not copied as the first lightweight pilot. Keep all EXT completion boxes open. Next: verified versioned general rights/export contract and platform adapter integration, then Apache pilot and larger packs. No legacy output/default changed.

## EXT-01C / EXT-02B — shared attribution and Core-backed candidates

[study-rights.json](study-rights.json) pins MIT Magic UI and Apache-2.0 UI SDK evidence for isolated studies only. Three self-contained motion files and root Apache license retained; root NOTICE and selected package/motion license/NOTICE paths probed with 404; broader notice review remains before promotion. Generator checks exact Git blob bytes, closure, revision, license and scoped notice decision, emits deterministic browser-safe source/license data; full texts and change notices included in export. No blanket rights approval or platform allowlist change. 

`src/platform/external-study/` contains bounded rubber-band resistance, radial sector, sampled spring and shared attribution; `src/service/external-study.mjs` reuses actual registered KPI purpose card via assembleComponents, adds selected beam or gesture plot, preserves Core CSS/script and supports registered palette/subtoken/family selection. Internal isolated candidate only; gesture numeric visualization is not interactive drag. Tests and Chromium captures added; Node/full CI pending. No old default or public channel registration changed. Next: exact-head CI, actual interaction, Studio/CLI/REST/MCP and production rights contract. Keep EXT completion boxes open.

## EXT-02C / EXT-11A — interactive study, Studio and CLI

Existing Core assembly reused; native range drag/keyboard control uses bounded precomputed resistance; direction buttons use UI SDK sector calculation; explicit spring release animates the bounded samples, reduced motion/visibility/pagehide cancel. No arbitrary runtime source. Studio `/studio/external-study` linked from Library, no default compilation, selected-only bounded cache and isolated Thumb, HTML/replay/notice/manifest export. `kit platform external-study <request.json>` invokes same Core. This adds an isolated Core entry, not production material registration or REST v1/MCP parity. New tests cover interaction and URL validation; full exact SHA Verify/Web pending. No measured FPS, human review, or production promotion. EXT gates remain open.

## EXT-02D — CI correction and channel parity (2026-12-13)

Verify run 49083059105 reported four Core refusals (KPI required label/value absent), one undeclared public service assertion, and generated site source drift. Correct the request with real KPI content, update explicit public service/test contract, use existing token roles, require standalone runtime inclusion. Add REST POST /api/v1/platform/external-study, OpenAPI schema, MCP assemble_external_study and Core/REST/MCP/CLI parity success/refusal/replay tests. Existing catalog/Blueprint and production license allowlist unchanged. Static site src mirror is produced from exact source contents using the same recursive copy mapping as scripts/build.mjs (not independent edits); full official rebuild/byte comparison is required in CI. Prior core failures are diagnosed, not claimed green until exact new head CI. No new component volume until the two initial candidates pass. No production promotion, visual approval or performance measurement.

## EXT-06A / EXT-07A — Magic UI creative batch (2026-12-13)

Eight new isolated presets from the pinned MIT public registry: aurora-text, line-shadow-text, dot-pattern, grid-pattern, striped-pattern, ripple, orbiting-circles, blur-fade. Three pattern presets share one material family concept; do not count variants as independent production components. Actual original TSX and exact blob per preset retained under third_party/magic-ui/56da040f33c58a697d7c39bff9ea1d5eb50646d3; shared root license, previously checked ancestor scope, no upstream React/Motion/Tailwind dependency or media bundled. Full per-preset provenance, adaptation description and MIT text exported. Static patterns, opt-in finite motion, reduced-motion and semantic text fallback; excludes per-dot random glow, arbitrary HTML/props, continuous loops. All are available through the same Core/Studio/CLI/REST/MCP candidate selection contract (10 presets total including previous beam and gesture). Added 16 mode-specific Core checks and eight two-mode browser captures; exact-head CI pending. No claim of production promotion, visual quality or performance certification. Earlier 4c7cb0ac generated and coverage jobs passed; other jobs still running at start of batch. Existing registry and legacy outputs unchanged; static src mirrors follow exact build copy mapping. Next: finish exact-head CI; expand source coverage and promote generic materials only after rights/quality gates.

## EXT-06B / EXT-07B — second creative and interaction batch (2026-12-13)

Seven additional isolated candidate presets: scroll-progress, number-ticker, word-rotate, typing-animation, animated-circular-progress-bar, glare-hover, liquid-shape. Six Magic UI files under previously checked MIT ancestor scope; first Libraries.dev candidate uses only public liquid-gooey geometry.ts and spring.ts (package MIT LICENSE and package.json reviewed; src LICENSE/NOTICE and package NOTICE probes 404). Full source/license preserved and per-candidate attribution; no new runtime dependencies, model, Pro content, images or external scripts. Liquid Shape is a scoped SVG silhouette study, not full upstream engine. Other Libraries.dev sources held: thinking-orbs core/profiles mention inkform/PlotterLab lineage; metal-fx mentions Paper Shaders; voice effects need explicit public/Pro closure review. Added native scroll progress, finite count, text rotation/reveal, range-controlled circular gauge, glare and liquid transition. 17 isolated presets total; distinct production material count unchanged. All channels reuse existing request/notice; new 14 Core mode fixtures and browser checks. Prior #55 CI was cancelled on repeated updates, so this batch is committed to a successor branch based on a747a26e16044f72f7c38f566a4e55bcf9cfba9e without moving #55. Exact-head integration and CI required before promotion. Static source mirror follows build copy mapping, not independent editing; full rebuild pending. No production release or license allowlist changes.

## EXT-05A / EXT-09A — reusable workspace study content (2026-12-13)

Five additional isolated presets: code comparison, terminal sequence, workspace dock, magnifier lens, animated event list. Pinned public Magic UI originals and MIT notice retained; no Shiki, Motion, icons, images, shell execution or user CSS/HTML. Existing coverage already verifies Tree View, Avatar Group and Code Block, so these are not counted as new copies. Strict optional content contract only for the five workspace presets, bounded escaped text, deterministic canonical replay, native keyboard controls, finite animations and reduced motion. REST and MCP schema carry the same Core content; Studio selects default specimens (custom content editing UI pending). 22 total isolated presets; not production registry promotion. New Core and browser tests added; exact SHA CI pending. Existing #55 CI unchanged. No full local repo checkout (connector only). Successor candidate remains separate to avoid cancelling #55.

## EXT-03A / EXT-04A — first Zag behavior pack (2026-12-13)

Four isolated reusable-behavior candidates: cyclic typeahead listbox, shift range selection, two-dimensional grid keyboard navigation, and reorder list (native desktop drag plus accessible move buttons). Root MIT and dom-query/collection package MIT metadata reviewed; nearest LICENSE/ LICENSE.md probes absent. Six original utility files and license preserved at exact SHA. Scoped per-preset evidence/attribution; no framework runtime, assets, unrestricted content or production registry modification. Runtime uses a fixed static script for cross-channel byte stability, bounded DOM lists, event-time search, explicit keyboard state, disabled skipping and no timers. Locale fixed to en for candidate prefix matching; further IME/RTL/touch drag and screen-reader/browser acceptance remains. 26 isolated presets including prior candidates. Existing requirements reused where possible; counts do not represent new official generic material families. New 8 mode Core fixtures and 4 two-mode browser scenarios. No full local execution; exact-head CI pending. Successor branch preserves #55's active verification; integrate only after verified. No production release or license allowlist changes.

## EXT-03B / EXT-04B — native overlay reuse instead of duplicates

[Native overlay reuse audit](native-overlay-reuse.md): nine existing target requirements already map to real Core families (eight EHI and Input Group). Added two combined assembly fixtures with cross-component focus/dismissal/scroll-lock/input preservation checks; 4 Core mode fixtures and 8 browser scenarios. Existing registry/legacy outputs untouched, no new vendor code, external candidate count remains 26. Existing #55 Verify completed successfully; Web integration pending at observation. New exact-head CI needed; no promotion claimed. Stacked candidate PR isolates validation from #55.

## EXT-08A — bounded surface pack, Paper shader intake gate

[Surface and shader review](shader-surface-pack.md): six new MIT surface presets (Hexagon Pattern, Retro Grid, Noise Texture, Progressive Blur, Light Rays, Meteors); 32 isolated presets total. Static SVG or CSS, finite optional meteor group, no WebGL or new runtime dependency. Paper Shaders root license/NOTICE and four shader entry blobs reviewed; no Apache shader code copied, production license allowlist unchanged. 12 Core mode checks and 6 two-mode browser scenarios added. Exact-head CI pending; no visual/performance/promotion claim. Third candidate branch built on #56 head to avoid invalidating its running checks; reconcile before integration.

## EXT-09B / EXT-10A — bounded AI signal and spatial candidates

[Signal/spatial review](signal-spatial-pack.md): three new Magic UI MIT adaptations (Glyph Matrix, Animated Beam, Spatial Icon Cloud). Existing AI/topology/spatial domain specimens reused in planning, not duplicated. Canonical optional state/seed/labels/items content, full provenance; native controls, no model/real action/map data, no new runtime dependencies. AI Elements six entrypoint observations held for Apache contract/closure; Dotted Map held for geographic data rights. Total 35 isolated candidates; 6 mode Core tests, bounds and three two-mode browser scenarios added. Exact SHA CI pending; no production promotion. #55 main merge 9716cbb1 verified; #56 remains under verification. Existing #56 head untouched.

## EXT-11B — searchable external catalog and selected-only data editing

35 candidate records in six functional groups, four source filters and editable-only filter. Metadata-only list, no eager iframe or compile; preserved search/selection in page URL, not in export URL. Eight data-capable presets use native typed fields, explicit apply, same-preset/mode JSON replay import, actual Core result in one sandboxed srcdoc and HTML/replay/notice/manifest download. Dirty state blocks export; invalid requests preserve last valid preview. Custom content goes through bounded 32 KiB POST, strict shape then Core validation; no shared LRU or URL content. Default-only LRU unchanged. Added metadata/route/filter/editor/replay/size/mobile/no-iframe tests; not executed locally. Exact-head CI pending; no new production material or source. #55 merged; #56 still under verification at observation. No new dependency. Custom content is transmitted to same-origin server; not a private on-device editor.

## EXT-12A — first single-document domain composition recipes

Four closed synthetic recipes (D04 developer review, D06 agent review, D13 operations review, D11 design review), each with two native KPI cards and three external fragments in one DOM (12 placements, 11 distinct external presets). No generic arbitrary concatenation: adapters are not universally ID-scoped, recipe-specific coexistence and duplicate ID check required. Same Core entry, REST enum/MCP/CLI and Studio selection/export. Domain recipes are separate from 35 material IDs; no external task/model execution, no shared application state; base manifest describes native components only and externalStudy.composition records actual fragments and canonical inputs. Per-source attribution deduplicated. Added eight Core fixtures and eight two-width browser scenarios plus Web export replay; exact-head CI pending, no registry promotion or domain completion claim. #56/#57 active checks preserved, successor branch is based on #57 head; retarget/reconcile after prior merge. No new vendor files or runtime dependency.

## EXT-13A — candidate promotion ledger and bounded surface composition

#58 Web/quality build failed at 459e81f7 due to tuple-array inference for public domain metadata `materials`; normalize IDs to strings, preserving bytes. New promotion-evidence.json records all 35 candidate IDs, scoped source/license evidence and explicit X0–X8 blockers; historical #55 CI evidence is not promotion. No candidate promoted. Five static surface adapters support a separate opt-in composition:surface request (1–3 distinct IDs, grid/stack, at most one SVG-filter-heavy material); real native KPI + ordered fragments, source notices and canonical replay. Reject arbitrary IDs, repeats, motion, HTML/CSS/GLSL. Studio uses ordered select fields and existing bounded POST; CLI/REST/MCP parity tests and browser tests added. Not a general Blueprint material kind. No dependency or legacy default changes. Update #58 instead of opening another stacked branch; full CI required, actual performance and human review still pending.

## EXT-12B/13B — bounded interactive composition and instance scope

12 allowlisted existing behavior/workspace/input/motion presets now support a separate candidate composition:interactive contract, 1–3 ordered instances including repetitions. Trusted default fragments only; explicit per-adapter fixed ID map, slot prefixes, label/output references, CSS ID selectors and known document lookups scoped to each instance. No arbitrary markup, caller runtime or new material IDs; legacy single-study bytes unchanged. One native Core KPI, one DOM, deduplicated source notices, canonical replay; existing Studio ordered selectors and REST/MCP/CLI contract. Tests cover all 12 duplicate instances, independent selection/gauge/dock, finite sequence isolation, reduced-motion and same-motion CSS target, invalid requests, channels and Studio. Static full-document lifecycle only, not general dynamic mount/unmount or shared application state. Exact-head CI not run locally; staged successor commit while #58 CI is running, no new stacked PR. No production promotion. Keep all existing X7/X8 blockers; scope transform is restricted to fixed trusted adapters, new adapters must be explicitly reviewed.
