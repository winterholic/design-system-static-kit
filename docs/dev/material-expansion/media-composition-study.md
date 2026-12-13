# EXP-14 · 미디어 구도 연구 (#52)

기준: #49의 quality-study-3 실제 출력, Actions 49047953100, 250 렌더/5 거부, 0 레이아웃 오류, 63 크롭 경고(21 조합 × 3모드). 실제 화면을 바꾸는 생산 코드가 아니다. 기존 후보 #44/#45/#49/#50/#51 CI에 영향을 주지 않도록 별도 branch push 연구 작업으로 진행한다.

- baseline: quality-study-3 그대로.
- framed: 기존 masonry 및 bento 셀 크기를 유지하며 대상 SVG만 meet로 구도를 보존한다. 의도치 않은 빈 공간도 수치로 기록한다. 모든 이미지에 적용하는 정책이 아니다.
- ratio-gallery: 3/4/6개 masonry 갤러리의 원본 비율을 기준으로 행 폭 배분, 700px 이하 2열, 420px 이하 1열. 캡션은 이미지 위가 아니라 아래에 보존. bento는 framed와 동일한 대안으로 검증하며 기존 카드 빈 공간 회귀를 피한다.
- 실제 4 템플릿 × 3모드 × 4폭 × 3대안. 1024/320 폭 추가, 각 갤러리/벤토 전체 및 개별 figure PNG. SVG 원본 viewBox, 텍스트/캡션, 표시 비율, 크롭/letterbox 비율, 그룹 높이, 가로 넘침, 기존 검사기 진단 기록.
- 완료 조건: 모든 측정 및 캡처, 런타임 오류 없음. 후보 적격 판정은 데이터 보존, 크롭 악화/신규 진단/넘침/캡션 누락 0. 적격이어도 letterbox·불필요한 세로 길이·시각 위계는 별도 사람 리뷰. 경고 제거 자체를 승격 조건으로 삼지 않는다.
- 로컬: `node --test tests/media-composition-study.test.mjs`, `node scripts/design-qa/media-composition-audit.mjs .qa/media-composition`. 기존 렌더 리비전 및 스냅숏 변경 없음. 실제 실행 및 사람 검토 전 완료 주장 금지.
