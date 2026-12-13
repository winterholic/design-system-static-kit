# EXP-14 · 전문 견본 전수 출력 감사

#44/#45 main 4a40517 병합 완료. 기존 단위 테스트는 45개 light replay, 6개 dark columns 보드, 대표 보드 상호작용 및 Web 채널 검증이다. 이를 미감·전수 브라우저 검증으로 과장하지 않는다.

실제 Core 목록에서 45개 견본 × 2모드 × 3폭(1440/1024/390) =270, 6개 보드 × 2모드 × 2배치 × 2폭=48, 총 318 화면을 수집한다. JSON exact replay, base Blueprint compile, 원래 standalone, network 차단, 실제 Chromium 화면, viewport overflow, heading/controls/중복 ID, 8회 Tab focus 관측, 기존 레이아웃 probe, 보드 iframe sandbox 및 내부 문서 실측. 모든 캡처와 JSON/index.html 저장. 접근 가능한 이름 단순 휴리스틱은 전체 접근성 적합성 판정이 아니다. DOM 기반 focus 관측은 각 기능 실행 성공을 증명하지 않는다.

누락/거부/재생 불일치/런타임 실패/보드 경계 실패는 감사 실패. 기존 layout 발견과 빈 probe는 숨기지 않고 기록; 전문가 견본에 기존 kit 검사기가 적용되는 분모도 별도 확인. 40개 domain relation과 실제 측정 연결은 보존하고 task-candidate/related-only/gap을 실제 완결 페이지로 세지 않는다. 미감은 PNG 검토 이후 판정. 생산 소스 변경 없음; #53 및 이미지 연구와 독립적인 main 기반 branch push로 실행한다.

## 첫 실측과 공통 가독성 개선 후보

Actions 49052056389 / 6f94230 / artifact 16649936309: 114/114 render, 318/318 width measurements, replay/runtime/overflow/unnamed/board isolation/empty scan 0. 기존 발견 222 errors: BODY_NARROW_COLUMN 76 (390), CONTROL_WRAP 74 (390:72,1024:2), CLIP_TEXT 72 (1440:36,1024:36). agent 48, topology 6, timeline 58, spatial 52, trade 32, civic 26, expression 0. 실제 390px agent approval PNG에서는 KPI와 별개로 대화·근거 카드가 2열, 본문 123px/16.1ch. timeline 절대 배치 막대 124×52에서 80px 잘림; spatial 좌석 48×48에서 상태 라벨 6.8px 잘림.

workspaces-readable-1: 모바일의 긴 control-card 포함 격자만 1열, KPI 격자 유지. 시간축 막대의 실제 좌표/폭/기간 유지, 자식 grid min-width 교정과 전체 aria-label/title/원본 inspector. 좌석 48px 및 좌표 유지, 상태 단축(가능/예약/불가)과 전체 리스트/aria-label/title 유지. 연구 DOM에서만 적용하며 생산 byte와 검사 규칙은 그대로. 318×2 동일 환경 전수 비교, 실제 신규 진단/기존 진단 및 board 내부 경계, 재현 캡처를 기록. 오류 감소 여부/접근성 및 실제 조작 검증 전 승격 금지. #53과 독립.

## 1차 실측 / 2차 잔여 오류 개선

Actions 49052681584 / 082339c / artifact 16650480568: 636/636 측정, 222→32 layout errors, resolved 244(경고 포함), 신규/worsened/overflow/runtime/replay/board 경계 실패 0. 기존 모바일 본문/컨트롤 및 좌석 clip 해결. 실제 후보 report에서 남은 28건: project/reservation 시간축 1440/1024의 34.4~137.8px 막대에 전체 날짜/상태가 잘림. ledger 4건: 1024/390의 대사 기록 내 은행만 있음/원장 기록 없음/은행 5,000원 한 문장.

workspaces-readable-2: desktop 실제 clip이 존재하는 timeline-view에만 번호 막대 및 전체 구간 key(번호·제목·트랙·상태/시간). 기존 button, 좌표/폭/높이, aria-label/pressed 및 클릭 이벤트 유지; mobile 원래 전체 텍스트 유지. ledger 대사 정보의 상태·원장·은행 값을 독립 줄로 표현, 원래 접근 이름 및 금액/누락 정보 보존. 기존 v1 코드/증거 유지. 원래 출력과 v2 636화면 재비교, timeline/ledger 영역 캡처 별도 보강. DOM 실험이므로 이후 runtime rerender/실제 조작/정식 revision 계약 검증이 별도 필요하다. 0 오류를 미감 승인으로 대체하지 않는다.
