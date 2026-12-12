# EXP-00 · 전문 작업대 파일럿 (D02 / D04 / D05)

기준 main: 14920fe030835430c07700598c9642bebd23917b. 기존 등록·handoff 감사와 다른 단위다. 새 공개 ID나 품질 상태를 바꾸지 않는다.

## 소스에서 확인한 재사용과 갭 가설

| 과업 | 재사용 대상 | 아직 증명되지 않은 기능 / 추가 판단 |
|---|---|---|
| D02 ERP 주문·재고 | purpose:table.business, table.dense, table.analytic, table.filterable, work.bulk-action-toolbar | 셀별 편집·취소·검증, 행별 부분 실패, 고정 식별 열. 기존 business 표는 정렬/선택과 상태 표시를 지원하지만 editable cell 계약은 없다. 별도 toolbar의 런타임은 document 전체의 data-work-select를 집계하므로 표와 선택 범위를 자동으로 결속한다고 볼 수 없다. |
| D04 개발 작업대 | purpose:table.tree, table.diff, table.log-viewer, navigation.tabs, component:resizable-panel | 트리는 펼침/접기와 키보드 이동을 지원하지만 파일 선택과 편집 패널의 데이터 결속은 별도 계약. diff는 읽기 전용 두 목록. resizable-panel은 first/second 텍스트 견본이며 임의 중첩 재료를 받는 workspace 원형으로 계산하지 않는다. |
| D05 API 관측 | purpose:table.inspector, table.log-viewer, work.search-toolbar, table.diff | inspector는 읽기 전용 key/value 정의 목록. 요청 헤더 편집과 민감값 마스킹·응답 탭·타임라인 간의 관계는 별도 기능. 실제 네트워크 호출은 범위 밖. |

소스: [table](../../../src/platform/families/table.mjs), [data-display](../../../src/platform/families/data-display.mjs), [work patterns](../../../src/platform/families/work-patterns.mjs), [layout](../../../src/platform/families/layout.mjs), [page placement](../../../src/platform/page-content.mjs), [pattern slots](../../../src/profiles/data.mjs).

## 실행 가능한 페이지 probe

`node scripts/audit-material-expansion-pilots.mjs evidence/material-expansion-pilots.json`

6개 요청: D02 정상 목록/빈 상태/독립 일괄 도구 동시 배치, D04 파일 트리·diff·로그 동시 배치와 순환 트리 반례, D05 마스킹된 헤더·오류 로그 동시 배치. 등록 예시의 상태/variant를 바탕으로 현실적 합성 콘텐츠를 입력한다. 실제 public assembleDesign 호출, 목적 마커와 기대 문구 확인, JSON 직렬화 뒤 HTML/CSS 바이트 replay, standalone 산출물 보존. 정상 요청 거부도 진단과 함께 기록하며 누락·잘못된 수락은 오류로 표시한다. 순환 트리의 페이지 요청 거부는 트리 검증 도달을 증명하지 않으므로 별도로 표시한다.

## 인수 경계

- render-replay는 화면이 실제 출력되었고 지정 문구·목적 마커·바이트 재현이 일치한다는 뜻이다. 상호작용 연결, 시각 미감, 정확한 DOM 위치 및 콘텐츠 범위까지 검증하지 않는다.
- D02 신규 그리드 후보는 셀 편집/취소, 입력 검증, 선택 범위 및 부분 실패·고정 열/마지막 열 도달이 기존 부품으로 불가능한지 확인한 뒤 확정한다.
- D04/D05 후보는 기존 트리·로그·diff를 재사용하되 패널 간 선택/초점, 1280/1440/1600 작업 공간 배치, 긴 경로, 마스킹된 오류/빈 상태를 확인한다. 마스킹은 합성 입력의 견본이며 보안 필터가 아니다.
- 외부 레퍼런스 3개/도메인, 실제 Chromium, Studio 전달·정확한 export, 사람 미감 리뷰는 미완료. 40개 도메인과 125개 재료의 최신 전수 결과가 아니다.
- 이번 세션은 직접 git clone이 DNS 제한으로 불가하여 실제 Core와 npm verify를 로컬에서 실행하지 못했다. CI 증거 확인 전 신규 컴포넌트 등록이나 EXP 완료 표시는 하지 않는다.
