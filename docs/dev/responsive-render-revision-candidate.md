# Responsive renderer revision candidate (PR #8)

## Why

Web #422 measured SaaS and mobile pass, six of seven composite cases; the public shell scan had zero unexempted errors/warnings at 5,376 measurements. Verify #442 failed context-unspecified byte parity (SaaS 265384 → 265660), platform preview parity, generated site and material coverage. Do not rebaseline the old outputs.

## Candidate contract

Optional closed enum `renderRevision: "responsive-1"` on assembly input. Persist the selection in `blueprint.materials.renderRevision`. The renderer emits the measured CSS corrections only for that explicit revision. Omission preserves the previously accepted renderer. Invalid values must be rejected at both boundaries. No freeform CSS, implicit migration, default changes, or request substitution. Existing preview cache keys include the request, so explicit revision requests are distinct. The composite audit now exercises the explicitly revised SaaS/mobile paths with the same fixtures and unchanged thresholds; the existing unversioned hash tests remain unchanged. The legacy chat proxy still fails.

This is a candidate extension, not a published API change. Before promotion: reconcile the public API/schema/ADR versioning policy (avoid globally changing the legacy generator version string), integrate latest main and #7, regenerate site/docs with the real build, run all CI, and explicitly plan opt-in adoption across Studio/CLI/REST/MCP with replay parity. No user-facing defaults have changed; no old Blueprint has been migrated. The current connector environment cannot run the repository build or commit freshly generated output. No generated files or expected hashes have been manually modified.

## Generated parity recovery

Verify #446 generated job 149667189602 executed audit, docs, build and check-generated; only the tracked gallery and source mirror diff remained. Restored the gallery by replaying every exact CI diff hunk against its original blob (all context and hunk counts matched); created blob `4fbdbfe847cb2b06cd1b7df99cfe8029bcdd4210`, matching CI's reported `4fbdbfe`. Four changed source mirrors use exact source blob IDs matching CI output, and the missing responsive-quality module is included as an exact source mirror. No preview images, expected response hashes, or thresholds changed. Material coverage already passed #446. This is recovery of CI-produced bytes, not a local build or a claim that re-verification has passed. Latest main 23931a87 has a further independent Studio CSS fix; integrate before promotion. #7 remains separate until its verification finishes.


## Explicit channel adoption

The Studio assembly URL supports `renderRevision=responsive-1` and a reversible choice in the layout controls. Omission still selects the existing renderer; an invalid explicit revision reaches Core rather than silently reverting. The choice survives shared URLs, content edits, preview device changes, stage navigation and Blueprint export. REST and MCP now advertise the same optional closed enum; the agent parity suite exercises the revised assembly and exact replay through all three channels. No automatic migration, cache bypass, old response hash updates or default changes. This is implemented on the consolidated candidate; browser and full verification are pending. The legacy conversation proxy remains a distinct failure and must not be waived.


### Conversation width follow-up

The legacy `team-chat` proxy remains a pinned-output audit case. A separate explicit 2.7 `responsive-1` migration audit retains the same six message texts, senders and tree, uses registered static-kit / standard / mobile-app materials, and checks Core/REST byte parity and the four existing viewport gates. At widths below 360px only, the sender/avatar share a row and the bubble spans the full row. No legacy template, old hash, or audit threshold is modified. Migration and browser outcome remain provisional until CI; this is not an AI-specific workflow.


## Public explicit conversation revision

CI ad5300df: the migrated chat passed all four viewports and axe/spacing/focus checks; the original team-chat route still reported two BODY_NARROW_COLUMN errors at 320px. Publish an explicit sibling route `/explore/team-chat/responsive` with exact compiled HTML and Blueprint endpoints, exact Studio share import, and visible links from the original detail/list. The old URL, 2.4 output bytes and strict legacy audit are unchanged. The composite audit now loads the real revised route and checks both Core/REST/served byte parity and all message content. The older route's known failure remains a release blocker until the legacy-output promotion policy is decided; no exemption or expected-failure conversion is made. New route and handoff pending browser CI.


## Exhibition promotion and historical compatibility decision

Promote only the measured base team-chat specimen to the current Exhibition card and representative image. The card links to the actual revised detail, exact static SVG serialization of revised HTML, actual registered palette seeds, and the same share payload as the revised detail. The legacy URL, original Blueprint, compiler bytes, existing pre-generated previews and other legacy theme variants remain untouched. This is a public presentation choice, not a default compiler migration.

The active composite quality gate still requires zero layout/spacing/accessibility/geometry/focus failures for every current case, including revised chat. The archived team-chat audit still runs identical widths/checkers, reports both known 320px findings as errors in its evidence, validates exact original bytes, and fails on any additional or changed finding. Its expected historical defect signature is exactly BODY_NARROW_COLUMN on messages 3 and 5, and is deliberately not counted as a clean design. This supersedes the earlier provisional decision to gate on an unchangeable legacy specimen. It does not change the detector or exemptions. Actual browser verification of the promoted route and Studio import/export is pending; no claim of an AI domain or of quality for every legacy theme variant.

## responsive-2 채널 통합 후보 (2026-12-13)

Core의 RENDER_REVISIONS를 서비스에서 읽기 전용으로 공개하고 REST/OpenAPI, MCP enum, Studio의 선택지에서 재사용한다. Studio에서 기존/반응형 개정판/템플릿 품질 개선판을 명시 선택하며, URL 공유·콘텐츠 편집·내보내기·새로고침·기존 버전 복귀를 두 opt-in 버전 모두 브라우저 테스트한다. CLI는 기존 runPlatformCommand를 그대로 쓰며 Core/REST/MCP/CLI의 같은 요청·봉투 및 replay 바이트를 대조한다. 알 수 없는 값 거부를 유지한다. 기본 선택과 2.4.0~2.7.0 기존 출력은 변경하지 않는다. #49의 두 실제 품질 감사 통과(571→0 및 433→0)는 실험 렌더의 증거이며 responsive-2 플랫폼/채널 및 사람 미감 검토는 별도 검증 대기.

## 통합 및 생성물 정합화 (2026-12-13)

#44/#45/#49가 main `4a40517`에 병합되었다. #50/#51의 Core는 통과했으나 generated job 150871057291/150872138512에서 site 소스 미러 및 단일 HTML 갤러리의 생성물 drift로 실패했다. 최신 main 위에 두 후보를 통합하고, 기존 main 변경을 보존한 채 소스 미러 및 CI가 실제 출력한 6개 gallery diff hunk를 원본과 일치 확인하여 반영했다. 새 CSS 모듈도 미러에 추가. 기존 #50/#51 SHA의 성공 증거를 신규 통합 SHA의 검증으로 대체하지 않는다. 새 Verify/Web 및 품질 감사 전 병합/승격 금지.

#53 generated job 150878677997 통과: 실제 생성물 drift 해결 확인. #51 Web job 150872138752에서 기존 agent workflow의 OpenAPI enum 고정값 `['responsive-1']` 때문에 단일 E2E 실패(492 pass/1 skip). 기존 단일 리비전 확인을 삭제하지 않고 Core enum 전체와 OpenAPI/MCP 광고, CLI/REST/MCP 실행 및 각 Blueprint 재컴파일을 검증하도록 확대. 새로운 SHA 전체 CI 필요.
