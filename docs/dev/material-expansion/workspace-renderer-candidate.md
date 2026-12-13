# EXP-14 · 전문 견본 가독성 개정판 2 후보

실측 근거: 49053280413 / a76f37d: 636 화면, 222→0 layout errors, 312 resolved(경고 포함), 신규/worsened/overflow/runtime/replay/board 경계 0. DOM 연구의 합격은 production 동작 또는 미감 승인이 아니다.

명시적 workspace request version 2에만 고정 CSS 및 저작 runtime 문자열 추가. version 1의 기존 성공 출력과 underlying domain envelope/base Blueprint 유지. 보드 version 2의 각 패널에는 실제 재생 request 추가. version 1은 여전히 기본이고 개인 전문 Studio의 기존 domain contract는 변경하지 않음. Core, REST/OpenAPI, MCP, CLI 전달, Library query/cache key/download/manifest를 함께 반영. 자의적 HTML/JS 입력 없음. Runtime은 기존 시간축 button/geometry/aria/선택을 유지하며 데스크톱 실제 clip에만 번호와 전체 구간 목록, 좁은 화면 복원; ledger 재렌더와 좌석 로컬 조작 이후에도 compact 처리. MutationObserver는 해당 기존 DOM 변경만 구독, 자체 변경 중 disconnect; resize는 rAF 합류.

실제 emitted HTML을 수정하지 않는 636 화면 재측정, runtime interaction 및 iframe 경계, Core/Studio replay 검증을 요구한다. preflight 생성물 diff 확보 후 통합 후보의 새 CI에서 검증. #53 main e9b6e6a 기준 독립 branch이며 media renderer 후보와 동시 병합하지 않는다. 인간 미감 및 범용 도메인 완결 페이지는 미완료.
