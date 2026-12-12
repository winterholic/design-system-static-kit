# EXP-01C · 읽기 전용 피벗 비교 행렬 후보

기준 main 682c6934c123965813c4caef055c4791e9b020a2. EXP-01A 편집 그리드 및 PR #18 ERP 표 계약 수정과 파일 충돌 없는 독립 후보. D08 BI 월별 비교와 D02 센터/기간별 재고 수량 집계에서 동일 구조를 검토한다.

## 참조와 기존 재료
- AG Grid [pivoting](https://www.ag-grid.com/javascript-data-grid/pivoting/) / [pivot totals](https://www.ag-grid.com/javascript-data-grid/pivoting-totals/): 행/열 차원과 값 집계 분리. Enterprise 구현을 가져오지 않는다.
- Power BI [matrix](https://learn.microsoft.com/en-us/power-bi/visuals/power-bi-visualization-matrix-visual), [no data](https://learn.microsoft.com/en-us/power-bi/create-reports/desktop-show-items-no-data): 비교 헤더, 합계, 빈 차원 표시의 필요성.
- Tableau [missing vs null](https://help.tableau.com/current/pro/desktop/en-us/missing_values.htm), [totals](https://help.tableau.com/current/pro/desktop/en-us/calculations_totals_grandtotal_turnon.htm): 결측과 null의 구분, 합계의 정의.
2026-12-12 공식 문서 관측. 코드·토큰·스타일 복제 없음. 기존 table.analytic/business는 이미 가공된 행/열과 총계를 표현하는 데 재사용 후보이며 table.grouped는 한 행 차원 중심이다. 본 후보는 두 선언 차원에 대한 원본 관측 집계 및 결측 의미의 별도 필요성을 검증한다. public family로 확정하지 않으며 기존 렌더로 동일한 계약을 충족할 수 있는지 후속 대조한다.

## 계약과 디자인
닫힌 입력, 고유 레코드 ID, 선언된 행/열, 동일 단위, 부호 있는 정수 합산만 지원. 행 40, 열 16, 관측 2000, 절댓값 10억 한도. 기록이 있는 0, null 관측, 아예 관측 없는 교차점, 부분 관측을 구분한다. null을 0으로 대체하거나 합계를 완전한 모집단 합계라고 부르지 않는다. 기록 순서가 집계 결과에 영향 없음. 통화 환산/평균/비율/중첩 그룹/라이브 쿼리/편집은 지원하지 않는다.
UI: 네이티브 표와 caption, 열/행 헤더, 수치 정렬, 단위, 관측 합계, 결측의 텍스트 표시, 고정 식별 열 및 헤더, 키보드 접근 가능한 내부 스크롤. 시각적 위계는 데이터와 합계 중심이며 장식 카드나 색만의 상태 표시를 추가하지 않는다.

## 검증 기록
독립 JS smoke: 총계 15, 관측 4, 미측정 2, 누락 교차점 2; partial 마커 및 중복 ID 거부 확인. Node 테스트 5개 추가: 집계/순서/결측/입력 거부/escape 및 2개 과업 데이터. 저장소 clone DNS 제한으로 실제 Node 전체 verify, Chromium, 생성물 재생성은 실행 전. 이 후보는 registry/Studio/export 및 기존 생성 바이트에 연결하지 않는다. RED/GREEN CI, 실제 페이지 D02/D08, 스타일 가족 비교, 모바일 및 데스크톱 geometry, G0~G8, 인간 리뷰 모두 별도 미완료. EXP-01 체크 유지.
