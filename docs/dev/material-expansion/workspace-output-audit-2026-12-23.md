# 전문 작업 공간 실제 출력 감사 · 2026-12-23

기준 main `15a4a2421c69a1dadae3c02eb36f9fab6fac5554`. 이전 시각 언어 감사는 고정 6개 목적을 조립한 비교 장면이며, 45개 전문 견본 전체의 화면 증거가 아니다. 기존 도메인 recipes의 Chromium PNG(운영/AI/디자인/개발 4종)에는 검토용 부품들이 서로 다른 높이로 배열되며 여백이 많이 남는 사례가 보인다. 해당 4종은 외부 재료 연구 견본이지 WORKSPACE_SPECIMENS의 대체 증거가 아니다.

- 실제 main 산출물: [general-1](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357578/artifacts/17594304010), [general-2](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357578/artifacts/17596035943), [general-3](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357578/artifacts/17593659297).
- general-1에서 4개 external-domain recipe의 light 1280/390 캡처 8장 열람. 후속 감사 대상 선정 참고용으로만 사용.
- 신규 `e2e/workspace-output-audit.spec.mjs`: 7개 그룹별 양 모드, canonical v1 45개 × 2모드 × 2폭 = 180 렌더; 가독성 v2 4개 × 2모드 × 2폭 = 16 추가 렌더. 현재 카탈로그 기준 총 196 케이스, 25 대표/반례와 v2 비교 대상의 PNG 최대 116장. 실제 DOM, 폰트 로드 및 2 animation frame 이후 기록. 긴 문서(6000px 초과)는 viewport 캡처로 표기.
- root overflow, 지역 스크롤, 노출 조작 요소 높이, runtime error, 문서 높이/본문 존재를 기록. 작은 버튼 개수는 진단 신호이며 WCAG 위반 단정이 아니다. assembly/render 및 빈 문서는 실패 게이트, overflow와 런타임 예외 등은 후속 triage로 보고한다. 실제 미감 승인 여부는 pending.
- 기존 Verify의 browser-evidence-general 산출물을 재사용한다. 새로운 workflow, dependency, 공개 ID 또는 제품 출력 변경 없음.
- 다음: JSON에서 결함 목록을 정렬하고 실제 PNG를 읽어 P0/1 수정, 수정 전후 동일 케이스 비교. 자동 테스트 통과를 디자인 승인으로 계산하지 않는다. 기존 #119의 생성물 일치 확인과 독립된 감사 경로이며 새 감사 CI는 아직 대기.
