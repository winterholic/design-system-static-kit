# EXP-01E · 재고 편집 목적 패밀리 통합 후보

기준 main ff07277a52714ed34e065021db98dd7eb8ba46fd. EXP-01A의 독립 구현을 범용 편집 스프레드시트라고 부르지 않고 재고 수량 조정 목적 패밀리로 한정한다. 제안 ID: purpose:table.inventory-adjustment. 기존 data-table 시각 구성원 해석을 재사용하고 편집 셀만 별도 native 구조를 사용한다. 기존 family, API, catalogVersion을 제거하거나 변경하지 않는다.

실제 공개 registry, component service와 page renderer 양쪽의 선택적 runtime, ERP listing table witness, ready/empty 일치 검사, 시각 패밀리 토큰 적용을 연결한다. JS 미실행 시 편집 버튼 비활성, IME 입력 중 Enter 무시, 행별 작업 접근 가능 이름, 숨은 버튼의 실행 차단. 서버 저장 및 일괄 편집/스프레드시트 방향키/일반 열 스키마는 미지원.

단독 assembleComponents, ERP assembleDesign, JSON export replay, 실제 브라우저 편집·IME 검증 시험 추가. 신규 등록이므로 coverage manifest, handoff data, 문서, site 소스 복제 및 gallery를 공식 생성기로 재생성해야 한다. 로컬 git DNS 제한으로 전체 실행/재생성 불가. Draft PR에서 검증하며 generated drift gate를 완화하지 않는다. 기존 125개 계약/스냅숏/Studio handoff 수치의 명시적 검토 필요. Studio 상세/REST/MCP 채널 및 전체 CI, 시각 비교, 사람 리뷰는 미완료. EXP-01 체크 유지.

## CI 1차 결과 및 재생성

초기 SHA a068952f에서 handoff baseline 누락, 125개 고정 단언, 생성물 drift가 확인됐다. 기존 125개 성공 경로 집합은 변경하지 않고 총 등록 수만 126으로 확장한다. 후보 브랜치 전용 재생성 작업은 기존 공식 생성 명령을 실행하고 새 재료 단위 시험 및 handoff 감사 통과 후 site/docs/cache만 동일 브랜치에 fast-forward 커밋한다. main 쓰기 및 강제 푸시 금지. 재생성 이후 임시 workflow 제거와 전체 PR CI 재실행이 필요하다.

재생성 1차 run 48924347557: 생성 명령은 통과했으나 신규 material 직접 검증 3건에서 미정의 `--kit-on-action`으로 조립 실패. 기존 버튼 패밀리와 같은 `--kit-onAction`으로 CSS 및 대비 쌍을 교정한다. 새 재생성 run은 비용이 큰 생성 전 직접 검증을 먼저 수행한다. 대비 검사를 완화하지 않는다.

## 생성물 반영 및 CI 환경 안정화

run 48924991682 성공: 직접 material 시험, 공식 생성물 재생성·byte 검사, handoff 전수 감사와 후보 브랜치 커밋(dd41153c)까지 통과. 임시 write workflow 제거. 봇 커밋 이후 PR checks action_required 상태이므로 사람 계정의 후속 커밋으로 정상 PR 검증을 시작한다. #22 run 48924686391/48924686433의 실패는 Chromium 설치 이전 Ubuntu 26.04 Microsoft apt 403이며 Core/coverage/generated 및 Web 본체는 성공했다. Verify/Web runner를 24.04로 고정해 재현 가능한 기반을 사용한다. 검증 명령·required checks는 변경하지 않는다. 전체 CI와 browser 성공 전 main 병합 금지.

후속 run 48926295058: static build generated 성공. coverage는 site/search-index.json 및 catalog chunks가 갱신된 뒤 2차 생성 시 신규 inventory ID의 목록 노출 1개와 합계 270→271이 추가되는 순서 의존성을 발견했다. 정확한 CI 출력 2개 hunk만 적용했다. 재검증 필요. 앞으로 catalog build 후 coverage 재생성 및 --check 순서를 사용한다.

## 전체 CI 결함 조치

run 48927119493: coverage/generated 성공, 전체 family layer registry·고정 ID·목적 수 누락, HTML marker와 runtime selector 중복, 대표 측정의 등록 수 125→126 차이, 390px 표 overflow 및 small text 확인. layer와 renderer registry를 완결하고 count/ID 기대값을 정확히 신규 등록으로 확장한다. 실제 grid track을 minmax(0,1fr), 스크롤 상자를 min-width:0 및 width:100%/border-box로 제한하고 작은 글씨 하한을 높인다. 전역 검사기/반례는 변경하지 않는다. 기존 측정의 대표 출력 수는 임의로 변경하지 않고 등록 수만 실제 live registry와 대조해 갱신한다. 공식 build 이후 coverage 생성 및 재검증, 직접 시험과 390px overflow 시험을 먼저 실행한다. 임시 workflow는 종료 후 제거 필요.

후속 run 48934721347: static-browser general 성공(390px overflow 해결), family 모바일 SMALL_TEXT 잔존. 실제 고정 ID가 두 번 선언된 위치를 제거하고, 모바일 heading 하한을 16px로 유지하며 숨은 edit 텍스트 대신 SKU가 포함된 명시적 접근성 이름을 사용한다. 접근성 SPEC은 품목별 이름/오류 연결/변경 수/잠금 검사로 강화한다. 전수 table family 측정을 공식 재생성 전에 추가해 실패 세부를 출력한다. stale preview 때문에 실패한 Web parity 및 Core preview는 재생성 이후에 재검증한다.

run 48951122462: scoped a11y assertion failure was caused by `one(dom, selector)` not accepting a scope parameter. It repeatedly read first-row SKU. Use query(dom,selector,row) and assert exactly one match for each row, including locked control. All names must still contain their own SKU. Retrigger candidate regeneration.

run 48952301452 전체 성공: 등록/접근성 집중 시험, 390px overflow 및 편집 browser, table family layout 전수, 공식 재생성, coverage bytes, handoff audit까지 완료. 생성물 커밋 e62b113a. 임시 branch-scoped regeneration workflow 제거 후 최종 전체 CI 재요청. EXP-01 완료 체크는 별도 유지.

## EXP-01F · 기본 Studio 전달 보강

#21의 generated baseline은 재고 조정 기본 전달에서 dashboard-grid detail 3개, ERP work 4개를 배치하여 거절되었다. 기존 단일 ERP 실물 조립이 통과한 계약을 바탕으로 이 목적 ID에만 자동 단일 work placement 후보를 추가한다. 명시적 배치 선택과 다른 패밀리의 기존 기본값은 바꾸지 않는다. URL의 compare/swap/content/export 전 단계에서 요청·콘텐츠·폭·단일 목적 재료 및 실제 Blueprint replay를 검증한다. coverage 정의 위치는 실제 등록 entry 모듈로 교정한다. 공식 coverage/build 재생성 및 전체 CI 전에는 Studio 지원 완료로 기록하지 않는다. 현재 #21 진행 중인 CI를 보존하기 위해 독립 후속 브랜치로 분리.

run 48954452166 성공: 공식 coverage/build/check-generated, Web unit 전수, material manifest 및 handoff 감사. 생성물 01849924. 임시 workflow 제거 후 main 대상 PR에서 최종 검증한다.
