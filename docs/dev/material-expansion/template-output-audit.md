# EXP-13/14 · 기존 템플릿 전수 실제 출력 감사 (2026-12-13)

목적: 85개 템플릿의 기존 디자인을 임의로 바꾸지 않고 실제 화면의 위계, 정렬, 여백, 정보 밀도, 레이아웃 문제를 전수 재검토할 수 있는 기준 증거를 만든다. 수치는 현재 카탈로그에서 동적으로 산출한다.

- 기존 createBlueprint + compileBlueprint를 사용하며 기본 Blueprint를 임의 수리하거나 새로운 렌더러를 만들지 않는다. 기본/명시 라이트/명시 다크의 3개 요청씩; auto 기본은 light 환경에서 측정한다. 명시 모드가 거부되면 원인 기록, 기본 거부는 증거 실패.
- 1440px 데스크톱 중심, 390px은 보조. 기존 production layout-quality 검사기 및 pageMetrics로 실제 측정. 원본 JSON replay의 HTML 바이트 동일성 확인.
- 모든 정상 결과의 1440×1000 상단 PNG, JSON 및 비교용 index.html 보존. 긴 페이지는 상단 캡처임을 명시, 전체 DOM 실측은 따로 기록. 네트워크 차단, 합성 데이터만 사용.
- 중복·누락·빈 검사·기본 거부·렌더 실패는 감사 실패. 기존 레이아웃 발견은 모두 기록하고 신규 미감 게이트로 일괄 실패시키지 않는다. 기존 CI gate 유지. 실제 사람의 시각 판단 및 후보별 수정은 후속.
- 로컬: `node scripts/design-qa/template-audit.mjs --out .qa/template-output`. 별도 Template output audit workflow는 이번 감사 구현 변경 시 및 수동 실행 시 동작하며 기존 Verify/Web를 교체하지 않는다. GitHub Actions artifact를 풀고 index.html을 연다.
- 현재 구현과 CI 요청만 완료; 실제 PNG, 측정 결과 및 템플릿 개선 건수는 실행 이후 기록한다. #43~45 진행 중인 후보를 변경하지 않는 독립 QA 단위이며 정식 템플릿/카탈로그 수를 늘리지 않는다.

## 1차 실측 및 수정 후보

기준 7b01c6d1 / Actions 49005831537: 85개 × 3모드, 250 렌더, 5 명시 라이트 거부, 기본 거부/런타임 오류/누락 0. 오류 571, 경고 63. 1440px 오류 119(작은 글자 48, 잘림 39, 바 정렬 20, 제목 줄바꿈 6, 좁은 본문 6), 390px 오류 452. 전체 작은 글자 480 중 SVG 라벨 390, 제목 90. 검사기의 코드별 결과 상한(12)이 있으므로 발견 수는 실제 결함의 완전한 개수라고 볼 수 없다.

quality-study-1: 검증된 기본 컴파일러 출력 위에 고정 작성한 후보 CSS만 적용한다. 제목/차트 라벨, 상품 카드 수축, 달력 캡션, CTA 폭, 텍스트 벤토 열, 인증/오류 셸의 헤더/본문 기하. 임의 CSS 입력 및 기존 Blueprint·공개 카탈로그 변경 없음. 현재 단계는 별도 실험 재생 계약이며 정식 출력 승격 아님. 기준/후보 동일 환경 전수 감사, 차이 JSON 및 양쪽 화면을 저장한다. 새 오류/거부 변화도 표시한다. 검사 규칙과 면제를 변경하지 않는다. 실제 미감 및 전체 조합 회귀 확인 후 버전 계약으로 통합한다.

## 2차 실측 및 캡처 교차 검토 (55beed38)

Actions [49006613494](https://github.com/winterholic/design-system-static-kit/actions/runs/49006613494), artifact 16631050612: 571→3 error (-99.47%), desktop 119→0, 390px 452→3, warning 63→63, runtime/누락/기본 거부 0. 250 rendered/5 refused unchanged. 568 resolved finding instances, 0 new diagnostic identities. **동일 경고의 악화는 기존 비교가 놓쳤다.** 실제 product-landing 전후 캡처와 report evidence를 비교하니 1440px 정사각 램프가 594×328.4에서 1214×206.9로 바뀌어 크롭 44.7%→83.0%(3 modes). 시각 회귀로 판단하고 승격하지 않는다. 390px forbidden 3모드의 18px 본문/294px 칸(25.7ch)이 남았다.

quality-study-2는 v1을 유지하면서 이미지 feature가 있는 벤토를 2열 확장 대상에서 제외하고, 좁은 에러 본문은 16px 상한만 적용한다. 비교기는 동일 SVG_SLICE_CROP identity의 cropPercent가 1%p 초과 증가하는 경우도 별도 기록한다. 전수 baseline 대비 새 진단, 크롭 악화, 상태 변화, 남은 error/runtime error가 있으면 후보 감사 실패. 기존 크롭 63건은 구도 판단이 필요한 경고로 기록하고 감추지 않는다. 신규 후보의 실제 결과 대기. 정식 출력/카탈로그 변경 없음.

## 3. 2차 실제 통과 및 승격 전 호환성 감사

932a3cd1 / [Actions 49007345393](https://github.com/winterholic/design-system-static-kit/actions/runs/49007345393), artifact 16630358882: 571→0 error, 63→63 warning, 0 new findings, 0 worsened SVG crop, 0 status changes, 250 rendered/5 refused both, runtime/누락/기본 거부 0. 동일 조건 1440/390px 전체 85 템플릿의 근거이며 전 테마·레이아웃 조합 보증은 아니다. 기존 경고는 여전히 별도 미감 검토 대상이다.

승격 전 독립 호환성 감사: 각 템플릿의 기본과 다른 실제 유효 테마 1개, 추천 단일 레이아웃 변화가 있는 각 템플릿의 실제 변화 1개, 누락 테마 보충. 테마 변형·팔레트도 실제 등록 ID를 고른다. 후보가 거부되면 사유 기록 후 다음 후보를 검사하며 no-op 레이아웃은 불인정. 1440/1024/390 실제 실측·정확 replay, 비교 JSON과 회귀 화면 저장. 기존 오류는 숨기지 않되 새 진단과 크롭 악화, 실행 오류, 누락을 게이트로 삼는다. 전체 카테시안 조합을 검사한다고 주장하지 않는다.

거버넌스의 기존 바이트 고정 규칙 때문에 현재 default 2.4.0, 2.6.0 및 opt-in 2.7.0 출력은 바꾸지 않는다. 다음 정식 렌더 리비전은 감사 결과 확인 후 별도의 명시적 버전 계약(validator, schema, compile, manifest, CLI, web, replay, 이전 해시 검증)으로 통합한다. 버전 번호/기본 전환은 아직 확정하지 않는다.

## 4. 변형 조합 실측 및 잔여 결함 추적

#47 / [Actions 49007979217](https://github.com/winterholic/design-system-static-kit/actions/runs/49007979217): 85/85 alternate templates, 54/54 themes, 69/69 changed eligible layouts, 154/154 paired, 1440/1024/390px. 433→12 layout errors, 0 regressions, 0 worsened crop, 0 runtime errors, 0 failed. 호환성 감사 통과이며 12건의 잔여 오류는 개선 완료가 아니다. 기존 버전의 정식 출력 및 사람 리뷰 상태는 그대로 유지한다.

후속 감사는 잔여 오류의 템플릿/테마/폭/locator/evidence와 해당 폭의 baseline/candidate PNG를 기록하고 로그에도 QUALITY_RESIDUAL로 출력한다. 기존 경고 전수 리뷰 및 12건의 수정은 별도 작업으로 남긴다. 새로운 증거 생성은 후속 CI 결과로 확인한다.

## 5. 잔여 오류 12건의 실제 수정 후보

#48 / [Actions 49011558649](https://github.com/winterholic/design-system-static-kit/actions/runs/49011558649): 154/154, 433→12, 회귀 0, Verify 및 변형 감사 성공. 로그에 남은 12건은 모두 BODY_NARROW_COLUMN이다. calendar-view case-029(console/soft-ops) 1024px 6건, case-030(workspace/type-geometric/bordered) 1024px 5건; team-chat case-143(insight/type-tech) 390px 1건. 달력의 이벤트 칸 59.6px, 채팅 본문 280px/27.5ch.

quality-study-3은 v2 전체 수정에 이어 기존 달력 점+전체 agenda 반응형 전환을 컨테이너 840px까지 확대하고, 좁은 채팅 말풍선의 가로 padding을 8px로 줄여 텍스트 폭을 확보한다. 실제 글자 크기와 검사 기준은 유지한다. v1/v2는 별도 replay 가능. 기본 85개 및 154 변형 감사 모두 오류 0을 요구하며, 달력 1024px/채팅 390px의 전후 화면도 저장한다. 실제 0건 및 신규 회귀 없음은 CI에서 확인하기 전에는 주장하지 않는다. 정식 렌더 버전 승격과 사람 리뷰는 아직 보류.

## 6. 플랫폼 렌더 경로 통합 후보

#49 변형 감사 [49047953082](https://github.com/winterholic/design-system-static-kit/actions/runs/49047953082) 154/154, 433→0 오류, 신규 회귀/크롭 악화/실행 오류 0. 기본 전체 감사 및 Verify는 별도 확인. 실제 2.7 플랫폼은 기존 renderRevision 계약을 재사용한다. responsive-2는 responsive-1 위에 공용 quality-study-3 CSS를 추가하는 명시적 opt-in으로, 생략/기존 responsive-1/2.1~2.6 바이트는 유지한다. 동일 CSS 모듈을 연구와 플랫폼이 읽고, 조립 요청·materials schema·컴파일·manifest·파일 해시의 일관성을 테스트한다. 4개 대표 목적 × 2모드 × 4폭 실제 플랫폼 브라우저 감사를 추가하며, 이전 진단은 유지하고 신규 회귀를 차단한다. 기존 85 템플릿의 기본 2.4.0 출력에 적용하거나 Studio 기본값/공개 채널의 별도 스키마를 승격하는 것은 이 후보의 범위가 아니다. 전체 검증·사람 리뷰 전 출시 완료로 기록하지 않는다.
