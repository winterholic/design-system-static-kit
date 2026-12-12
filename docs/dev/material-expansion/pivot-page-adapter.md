# EXP-01D · 기존 분석형 표로 피벗 과업 연결

기준 main ff07277a52714ed34e065021db98dd7eb8ba46fd. #18 ERP 조립 및 빈 상태 수정: Web/Verify/파일럿/목적 handoff 4개 성공, 병합 0de6a726. #19 비교 후보: Web/Verify/목적 handoff 3개 성공, 병합 ff07277a. 통합 main 후속 CI는 별도 확인한다.

## 재사용 판단
원본 관측을 집계하는 buildPivot은 기존 분석형 표에 없는 계산이다. 하지만 6개 이하의 비교 차원에서는 기존 purpose:table.analytic의 표·합계·스크롤을 재사용할 수 있다. 최대 8열(축/합계 포함)이므로 그 이상은 명시적으로 거부한다. 숫자 포매터가 null을 0으로 바꿀 수 있으므로 결측이 포함된 열은 전체를 텍스트로 유지하고 정렬을 끈다. 숫자만 완전한 열은 기존 number 렌더러를 그대로 사용한다. 누락/미측정/0/부분 합계를 구분하고, 상단 4개 지표는 실제 입력에서 계산한다. 정적 dashboard-grid의 detail 슬롯을 사용하며 ERP 편집 업무 자체를 대체하지 않는다.

## 증거와 한계
- D02 센터별 재고 조정과 D08 채널별 매출 비교의 합성 입력.
- 내부 adapter는 공개 assembleDesign의 요청을 만든다. 등록된 분석형 표로 정상 페이지를 조립하고 light/dark JSON export→HTML/CSS replay를 검사하는 Node 시험과, Chromium 390/1280/1440/1600에서 합계·포커스·스크롤 끝·overflow를 확인하는 시험 추가.
- 이 단계는 새로운 목적 ID나 사용자용 API를 도입하지 않는다. 별도 candidate renderer의 넓은 비교 범위, 고정 첫 열, 결측 셀도 숫자 정렬을 유지하는 구조, 행 헤더 의미, 사용자 차원 변경/Studio 연결은 별도 필요성 검토 대상이다.
- 로컬 git DNS 제한 재확인. 실제 Core/Chromium/verify는 이 PR CI 확인 전 미검증. 기존 카탈로그/생성물 변경 없음. 미감 및 실제 서비스 도메인 사용자 검토 대기. EXP-01 체크 유지.
