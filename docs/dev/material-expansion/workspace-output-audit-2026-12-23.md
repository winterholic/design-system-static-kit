# 전문 작업 공간 실제 출력 감사 · 2026-12-23

기준 main `15a4a2421c69a1dadae3c02eb36f9fab6fac5554`. 이전 시각 언어 감사는 고정 6개 목적을 조립한 비교 장면이며, 45개 전문 견본 전체의 화면 증거가 아니다. 기존 도메인 recipes의 Chromium PNG(운영/AI/디자인/개발 4종)에는 검토용 부품들이 서로 다른 높이로 배열되며 여백이 많이 남는 사례가 보인다. 해당 4종은 외부 재료 연구 견본이지 WORKSPACE_SPECIMENS의 대체 증거가 아니다.

- 실제 main 산출물: [general-1](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357578/artifacts/17594304010), [general-2](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357578/artifacts/17596035943), [general-3](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357578/artifacts/17593659297).
- general-1에서 4개 external-domain recipe의 light 1280/390 캡처 8장 열람. 후속 감사 대상 선정 참고용으로만 사용.
- 신규 `e2e/workspace-output-audit.spec.mjs`: 7개 그룹별 양 모드, canonical v1 45개 × 2모드 × 2폭 = 180 렌더; 가독성 v2 4개 × 2모드 × 2폭 = 16 추가 렌더. 현재 카탈로그 기준 총 196 케이스, 25 대표/반례와 v2 비교 대상의 PNG 최대 116장. 실제 DOM, 폰트 로드 및 2 animation frame 이후 기록. 긴 문서(6000px 초과)는 viewport 캡처로 표기.
- root overflow, 지역 스크롤, 노출 조작 요소 높이, runtime error, 문서 높이/본문 존재를 기록. 작은 버튼 개수는 진단 신호이며 WCAG 위반 단정이 아니다. assembly/render 및 빈 문서는 실패 게이트, overflow와 런타임 예외 등은 후속 triage로 보고한다. 실제 미감 승인 여부는 pending.
- 기존 Verify의 browser-evidence-general 산출물을 재사용한다. 새로운 workflow, dependency, 공개 ID 또는 제품 출력 변경 없음.
- 다음: JSON에서 결함 목록을 정렬하고 실제 PNG를 읽어 P0/1 수정, 수정 전후 동일 케이스 비교. 자동 테스트 통과를 디자인 승인으로 계산하지 않는다. 기존 #119의 생성물 일치 확인과 독립된 감사 경로이며 새 감사 CI는 아직 대기.

## #120 완료 후 실제 PNG 검토 및 후속 감사 보강

#120 Verify [51193294514](https://github.com/winterholic/design-system-static-kit/actions/runs/51193294514) 성공, main 병합 `a09d0324`. [general-3 ZIP](https://github.com/winterholic/design-system-static-kit/actions/runs/51193294514/artifacts/17605228163)에서 v1 light 390px 대표 25종 중 24종을 실제 이미지로 비교하고, v2 light 390px 4종을 확인했다. 캡처는 전체 페이지를 축소한 비교본이므로 정확한 조작 크기 수치로 해석하지 않는다.

- v1: 에이전트 실행, 학습·의료·인사, 그래프, 일정, 좌석, 원장, 거래 등에서 주요 두 패널이 390px에서도 나란히 배치되어 긴 좁은 열과 과도한 빈 영역이 생긴다. 원장·행렬은 내부 표 가독성도 저하된다.
- v2: 행렬·좌석·간트·원장 네 견본의 주요 패널이 한 열로 전환되는 것을 확인했다. 단, 네 통계 카드까지 한 열로 쌓여 첫 화면 정보 밀도가 낮아지는 교환 관계도 보인다. 나머지 v2 41개는 기존 PNG로 승인할 수 없다.
- ZIP에는 PNG 및 그 파일 기반 attachments는 존재하지만 body로만 attach한 workspace JSON은 없다. 따라서 측정 수치를 추정하지 않는다.
- 후속 후보: JSON을 실제 outputPath 파일로 저장·attach하고, 기존 196 렌더에 v2 mobile 82개를 추가해 278 렌더(45개 전부의 v1/v2 mobile 양 모드)로 확대한다. PNG 예산 최대 116장은 그대로 유지한다. grid 폭, 좁은 병렬 배치, root overflow, 문서 높이, 런타임 오류를 직접 비교한다. 이 값은 triage 신호이며 미감 승인이 아니다.
- v1 byte 계약을 변경하지 않는다. v2 전수 결과에서 통계 카드 2열 유지/주요 작업 패널 1열 등 공통 레이아웃 개선안을 별도 계약으로 검토한다. 모바일 실기기 검증은 미완료다.

## 모바일 실제 레이아웃 수정 후보

#120의 실제 PNG에서 v2는 큰 패널을 세로로 배치하지만 4개의 작은 KPI도 1열로 쌓이는 비효율이 확인되었다. 이 PR에 검증 자동화뿐 아니라 v2 전용 CSS 수정도 포함한다.

- 직접 자식이 모두 KPI인 그리드만 사용 가능한 폭에 따라 최소 144px 카드를 자동 배치한다. 390px 대표 화면은 2열을 목표로 하고, 320px 및 좁은 iframe에서는 폭에 따라 1열을 허용한다.
- inspector가 들어간 작업 그리드는 모바일 1열, 자연 높이, 원래 DOM 순서 유지. 작은 KPI와 긴 작업 패널을 동일한 배치 규칙으로 처리하지 않는다.
- KPI 값은 좁을 때 줄바꿈 가능; 내부 차트·좌석·시간축 위치 및 키보드 동작, v1 원본/Blueprint/서비스 요청/데이터는 변경하지 않는다.
- v2의 standalone CSS 바이트는 의도적으로 변경된다(동일 리비전의 replay 결정론은 유지). v1 출력 경로는 수정하지 않는다. 별도 공개 버전과 dependency를 추가하지 않는다.
- 7개 실제 작업 그룹의 대표 견본 × light/dark × 390/320/1280 브라우저 회귀를 기존 workspace-readable E2E에 추가한다. 기존 278 렌더 감사에서 전체 비교를 수집한다. 새 CI 및 PNG 확인 전에는 개선 성공/미감 승인으로 기록하지 않는다.
