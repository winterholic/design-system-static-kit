# EXP-13/14 · 등록 페이지 패턴 실제 출력 감사

기준 main 9a9b17737be1a1745eb5410389e014c141139996. #128~131 병합 완료, #132/#133 별도 CI 진행 중. 기존 45개 전문 견본 감사, 시각 스타일 연구, 85개 레거시 템플릿 감사와 다른 분모다. 레이아웃 재료 24개를 24개 완결 페이지 패턴으로 세지 않는다.

- Core PURPOSES 및 mobile-app pagePatternsFor에서 실제 등록 경로를 직접 얻는다. 기본 9개 + 모바일 2개(현재 11개). 모바일 요청은 기존 실제 채널 계약의 list/form을 사용한다. 그 외 패턴은 기본 합성 예제이며 도메인 과업 완료를 의미하지 않는다.
- 11 패턴 × light/dark × 기본 렌더/opt-in responsive-3 × 320/390/768/1280 = 176 scan, 390/1280 PNG 최대 88장. 실제 공개 assembleDesign → 동일 Blueprint compileBlueprint 재생, 버전 외 재료 선택 고정, 네트워크 차단, 실제 layout-quality scan/DOM/런타임. 원본 Blueprint 변경 금지.
- 기본 렌더와 명시적 responsive-3의 결과를 별도로 기록한다. 화면 캡처는 긴 문서 6000px 초과 시 viewport로 표시한다. outputPath에 JSON/PNG를 실제 파일로 저장해 CI artifact에서 누락되지 않게 한다.
- 실패/거부/빈 화면/재생 불일치/런타임 오류/누락 검사 등은 별도 판정. 레이아웃 진단·중복 ID·가로 넘침은 원본 실측 그대로 기록하고 자동 미감 점수나 완료 승인으로 사용하지 않는다. 신규 면제 없음.
- 실행: npx playwright test e2e/page-pattern-output-audit.spec.mjs. 기존 Verify 실행의 실제 브라우저 검증 결과에 포함. 신규 런타임/공개 계약/기본 출력 변경 없음.
- 이 작업은 감사 구현 및 CI 요청 단계. 실제 176개 scan 성공 및 PNG 확인, 비교 결과, 후속 결함 수정은 증거 확보 후 기록한다. #52 미디어 크롭의 기존 responsive-3 후보 증거와 실제 legacy 기본 화면의 차이를 유지한다.
