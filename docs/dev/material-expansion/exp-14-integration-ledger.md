# EXP-14 · 통합 안정화 및 교차 채널 게이트 (2026-12-13)

## 실제 통합 근거
- #41 b885a6a9: Verify/Web/Purpose handoff route audit 성공. main 병합 05b0bc03, tree 2d90fda9356c8a0f9975cbd8ab788e4c00990a41 일치.
- #42 87f31332: Verify/Web 성공. main 병합 85d67c92, tree 2874199ceb35d43bf601d034616deb515b576eea 일치. main 후속 워크플로 진행 중.
- #43 c976815f: CI 생성 갤러리 diff 동기화, generated/material-coverage 성공; 다른 게이트 진행 중.
- #44 ebe17eab: Web TS7006 2건 수정; 검사기 설정 유지; 재검증 중.
- 위 실제 검증 증거는 해당 SHA에만 적용한다. CI 진행 중인 후보는 main 완료로 표시하지 않는다.

## 교차 채널
- metadata-only GET /api/v1/platform/workspaces 및 list_workspace_specimens, CLI platform workspaces.
- POST /api/v1/platform/workspace-specimen 및 assemble_workspace_specimen, CLI platform workspace-specimen.
- POST /api/v1/platform/workspace-board 및 assemble_workspace_board, CLI platform workspace-board.
- 기존 Core 함수와 봉투만 사용. REST OpenAPI와 MCP 도구 및 CLI 명령 표 등록. 기존 rate budget, 입력 경계, 버전 검사, 실패 결과 유지. 보드는 최대 3개이므로 기존 조립 비용의 3배.
- 목록에서 합성 후보의 ID를 확인한 뒤 실제 출력 요청. 보드는 독립 문서 조합이지 통합 단일 페이지가 아니다. 실제 업무 실행, 임의 HTML·CSS·URL 없음.
- 교차 채널 성공/실패 동등성 테스트 추가. 검증 대기.

## 아직 완료하지 않은 게이트
G0~G8 및 D01~D12 체크는 유지. 40개 도메인 완결 페이지, 85개 템플릿 재검토, 시각 후보의 실제 미감·접근성/다중 도메인 및 정식 등록, 공개 재료로 조립되는 상호작용 구조, 성능 재측정 및 운영 smoke가 필요하다. 기존 CI 통과를 미감 승인으로 대체하지 않는다.

## 실제 시각 출력 보강

[실제 시각 언어 출력 감사](visual-output-audit.md). 후보 전용 CSS 특이도 및 입력 상자 경계 보강, 17종 × 2모드 렌더/거부 증거, 12개 실제 Chromium PNG와 계산 스타일 기록을 기존 브라우저 산출물에 연결. CI 및 사람 검토 대기.

## Web library regression and parity assertions

#44 fix 818e8547 carried forward. Explicit accessible filters, preview above list, bounded result cache, actual search and ordered board export. Cross-channel parity now asserts actual success of valid specimens/board/list, and rejection of duplicate board, before comparing envelopes. Previous Web suite only library E2E failed; do not promote until new Web and Verify pass.
