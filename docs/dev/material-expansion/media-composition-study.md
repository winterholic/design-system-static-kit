# EXP-14 · 미디어 구도 연구 (#52)

기준: #49의 quality-study-3 실제 출력, Actions 49047953100, 250 렌더/5 거부, 0 레이아웃 오류, 63 크롭 경고(21 조합 × 3모드). 실제 화면을 바꾸는 생산 코드가 아니다. 기존 후보 #44/#45/#49/#50/#51 CI에 영향을 주지 않도록 별도 branch push 연구 작업으로 진행한다.

- baseline: quality-study-3 그대로.
- framed: 기존 masonry 및 bento 셀 크기를 유지하며 대상 SVG만 meet로 구도를 보존한다. 의도치 않은 빈 공간도 수치로 기록한다. 모든 이미지에 적용하는 정책이 아니다.
- ratio-gallery: 3/4/6개 masonry 갤러리의 원본 비율을 기준으로 행 폭 배분, 700px 이하 2열, 420px 이하 1열. 캡션은 이미지 위가 아니라 아래에 보존. bento는 framed와 동일한 대안으로 검증하며 기존 카드 빈 공간 회귀를 피한다.
- 실제 4 템플릿 × 3모드 × 4폭 × 3대안. 1024/320 폭 추가, 각 갤러리/벤토 전체 및 개별 figure PNG. SVG 원본 viewBox, 텍스트/캡션, 표시 비율, 크롭/letterbox 비율, 그룹 높이, 가로 넘침, 기존 검사기 진단 기록.
- 완료 조건: 모든 측정 및 캡처, 런타임 오류 없음. 후보 적격 판정은 데이터 보존, 크롭 악화/신규 진단/넘침/캡션 누락 0. 적격이어도 letterbox·불필요한 세로 길이·시각 위계는 별도 사람 리뷰. 경고 제거 자체를 승격 조건으로 삼지 않는다.
- 로컬: `node --test tests/media-composition-study.test.mjs`, `node scripts/design-qa/media-composition-audit.mjs .qa/media-composition`. 기존 렌더 리비전 및 스냅숏 변경 없음. 실제 실행 및 사람 검토 전 완료 주장 금지.

## 실측 1차 및 개선안 2 (2026-12-13)

Actions 49049552131, artifact 16649285636: 36행×4폭=144 화면, 실패 0. framed 최대 크롭 0 / 최대 letterbox 61.7% / 신규 진단 0. ratio-gallery 최대 크롭 0 / letterbox 44.7%(벤토) / 신규 24(OVERFLOW_X error 12, LABEL_WRAP warn 12). 모두 기존 캡처의 실제 locator에서 확인했다. 320px agency-home·wedding-invite 각 세 모드에서 page 및 요소가 48px 넘침(12). agency-home 390/320px의 2/6번 캡션 폭 65.5/33px 및 64/32px(12). 12개 track의 gap과 count-specific selector가 반응형 span을 이겼다. 기존 두 안을 승격하지 않는다.

ratio-gallery-2: 기존 실험을 유지하고 700/420px container에서 실제 track 2/1열, 479px viewport 이하 1열 보장. 동일 specificity의 count selector로 span/row reset, 6개 갤러리 마지막 행을 5/4/3으로 변경. 4개 방식 × 4 템플릿 × 3모드 × 4폭=192 화면 비교. 기존 연구·생산 코드는 그대로 유지. 신규 실측 및 미감 리뷰 대기.

## 2차 실측 및 실제 캡처 리뷰 / 3차 후보

Actions 49051377724 (c0a37c9), artifact 16649632906: 48행×4폭=192 화면, 전수 완료. ratio-gallery-2 크롭 0, 신규 진단 0, layout error 0, 최대 letterbox 44.7%(product-landing). framed 최대 letterbox 61.7%, ratio-gallery 최초 안 신규 24 유지. 실제 1440px 그룹 PNG 교차 검토: stay-detail은 이미지 내용과 캡션 보존이 좋아졌으나 wedding-invite의 좁은 중앙 컨테이너는 두 열 이미지 높이가 불균형해 큰 행 공백. agency-home 390px 그룹 높이 1771→2393.9px(+35%), stay-detail 877.5→1268.9(+45%), wedding 1170→1531.9(+31%). 1440px product feature의 이미지 내부 여백 44.7%로 구도 보존형이 지나치게 작아짐. 자동 적격과 실제 미감은 구분한다.

ratio-gallery-3: 421~700px container에서 원본 비율에 맞춘 8:4/4:8 행, 내부 track gap 대신 item padding; 380~479px viewport에서 실제 2열로 모바일 밀도를 개선하고 320px 단일 열 유지. 1180px 이상 미디어 feature 벤토에서 2+2 트랙 비율 0.7/1.3으로 배분하여 그림 셀 폭을 줄인다. 기존 안/계약 그대로, 5개 방식×4 템플릿×3모드×4폭=240 화면. 목표는 v2 신규 진단 0/크롭 0 유지, 모바일 높이 및 1440 벤토 letterbox 감소. 실제 결과와 새 화면 리뷰 전 승격하지 않는다.
