# EXP-01A · 편집형 데이터 재료 후보

## 선행 실측
[run 48915547639](https://github.com/winterholic/design-system-static-kit/actions/runs/48915547639), ed2a0956.
- D02 목록: PAGE_REQUIRE (metric 목적 마커가 listing의 표 의미를 충족하지 못함). 빈 상태: P_SELECT_EMPTY. 작업 도구: listing 맥락 미지원.
- D04 트리·diff·로그: render-replay 성공. 순환 트리: P_RENDER에서 순환 거부 확인.
- D05 inspector+log: insights에 한 개 카드만 있어 P_PAGE_SLOT. 단일 전체 요청과 단일 슬롯 그룹은 다르다.
- 정상 1/5, 의도적 반례 1/1. 감사 job 성공은 전체 과업 성공이 아니다.

## D02 참조 및 선택
- [WAI APG Grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/): 복합 grid의 탐색/편집 모드 전환을 참고. 후보는 아직 native table + native inputs를 사용하고 role=grid/방향키 구현 완료라고 주장하지 않는다.
- [AG Grid editing](https://www.ag-grid.com/javascript-data-grid/cell-editing-start-stop/): Enter/Escape 편집 수명주기 참고.
- [MUI editing](https://mui.com/x/react-data-grid/editing/): 검증 오류와 편집 상태 분리 참고; [persistence](https://mui.com/x/react-data-grid/editing/persistence/)와 [pinning](https://mui.com/x/react-data-grid/column-pinning/)에서 로컬 변경/저장 경계와 고정 열의 역할 참고. 코드·스타일 복사 없음.

## 구현 후보
내부 모듈 `src/platform/families/inventory-grid-candidate.mjs`: 닫힌 재고 입력, 중복 ID 거부, 수량 상한 검증, 결정론적 HTML, 토큰 기반 밀도, 첫 열/헤더 고정, 행별 편집/취소/적용, 오류와 읽기 전용, 독립 인스턴스, 로컬 변경 이벤트. 서버 저장 없음. 부분 실패는 입력된 상태를 표시하는 견본이다. 재고 조정에 특화된 후보이며 범용 편집형 그리드 public ID를 아직 확정하지 않는다.

Node 계약 테스트 및 Chromium 후보 테스트 추가. 자동 검증 전에 verified로 승격하지 않는다. 레퍼런스는 D02만 충족; D04/D05 참조 조사 별도. 기존 레지스트리·generated artifacts·기존 출력 바이트 미변경.

남은 것: 실제 ERP listing marker의 좁은 의미 계약 수정(단순 요구 완화 금지), listing 호환 빈 상태 및 bulk scope, D05 슬롯 단일 배치, D02/D08 공통 원형 계약, 플랫폼 기반 컴포넌트/목적 패밀리 통합, 시각 패밀리 실제 비교, Studio/REST/MCP/export/replay, 전체 verify 및 인간 리뷰. 현재 후보 렌더/런타임을 공개 조립 경로로 계산하지 않는다.
