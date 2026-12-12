# EXP-13/14 · 기존 템플릿 전수 실제 출력 감사 (2026-12-13)

목적: 85개 템플릿의 기존 디자인을 임의로 바꾸지 않고 실제 화면의 위계, 정렬, 여백, 정보 밀도, 레이아웃 문제를 전수 재검토할 수 있는 기준 증거를 만든다. 수치는 현재 카탈로그에서 동적으로 산출한다.

- 기존 createBlueprint + compileBlueprint를 사용하며 기본 Blueprint를 임의 수리하거나 새로운 렌더러를 만들지 않는다. 기본/명시 라이트/명시 다크의 3개 요청씩; auto 기본은 light 환경에서 측정한다. 명시 모드가 거부되면 원인 기록, 기본 거부는 증거 실패.
- 1440px 데스크톱 중심, 390px은 보조. 기존 production layout-quality 검사기 및 pageMetrics로 실제 측정. 원본 JSON replay의 HTML 바이트 동일성 확인.
- 모든 정상 결과의 1440×1000 상단 PNG, JSON 및 비교용 index.html 보존. 긴 페이지는 상단 캡처임을 명시, 전체 DOM 실측은 따로 기록. 네트워크 차단, 합성 데이터만 사용.
- 중복·누락·빈 검사·기본 거부·렌더 실패는 감사 실패. 기존 레이아웃 발견은 모두 기록하고 신규 미감 게이트로 일괄 실패시키지 않는다. 기존 CI gate 유지. 실제 사람의 시각 판단 및 후보별 수정은 후속.
- 로컬: `node scripts/design-qa/template-audit.mjs --out .qa/template-output`. 별도 Template output audit workflow는 이번 감사 구현 변경 시 및 수동 실행 시 동작하며 기존 Verify/Web를 교체하지 않는다. GitHub Actions artifact를 풀고 index.html을 연다.
- 현재 구현과 CI 요청만 완료; 실제 PNG, 측정 결과 및 템플릿 개선 건수는 실행 이후 기록한다. #43~45 진행 중인 후보를 변경하지 않는 독립 QA 단위이며 정식 템플릿/카탈로그 수를 늘리지 않는다.
