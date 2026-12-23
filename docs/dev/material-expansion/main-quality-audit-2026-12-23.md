# 2026-12-23 main 통합 및 실제 렌더 감사

기준 SHA `15a4a2421c69a1dadae3c02eb36f9fab6fac5554` (KST 2026-12-23). #116~118 병합 및 main [Verify 51171357578](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357578), [Web 51171357469](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357469), [Route 51171357665](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357665) 모두 성공. 이전 #118 PR 증거: Core 2458 pass / 2 skip / 0 fail, 정적 Chromium 1213 pass, 일반 Web 527 pass. 이 숫자는 PR 실행 분모이며 main의 개별 수치로 전용하지 않는다.

## 실제 화면 관찰

main Verify 일반 3번 shard의 [browser-evidence-general-3](https://github.com/winterholic/design-system-static-kit/actions/runs/51171357578/artifacts/17593659297) ZIP에서 Quiet 및 Swiss/Terminal/Retro/Organic/Sculpted 6종 × 라이트·다크 실제 1280px PNG 12장 추출·비교. 동일 장면의 스타일 차이(경계선, 모서리, 밀도, 음영)는 관측됐다. 다음은 검토자가 발견한 결함이며 사람의 미감 승인과 다르다.

| 관찰 | 근거 | 조치 |
|---|---|---|
| KPI 추세선 내부 검은 면 | 12장 모두, 열린 path에 chart chunk의 fill:none이 누락된 플랫폼 조립 | study scope에 기존 chart stroke/fill 규칙 복원, 실제 computed CSS 검사 |
| 버튼 하나가 KPI와 같은 큰 행을 차지해 공백 발생 | Quiet/Terminal/Sculpted 등, 1280px scene | study 전용 grid areas에서 KPI와 검색/버튼을 한 밴드로, 좁은 화면 DOM 순서 유지 |
| 비교 장면이 실제 완결 업무 페이지가 아님 | 고정 6개 목적, 단일 palette/context/type, 확인 모달 specimen | 스타일 비교 증거로만 취급; 다른 목적/페이지에 일반화 금지 |

수정 후보는 아직 CI/새 PNG 재검증 전이다. 기존 등록 시각 12종의 trait 정의와 API 봉투, 레거시 chart renderer는 그대로 둔다. 초기 공통 KPI CSS 변경은 context-unspecified 출력의 고정 바이트 계약을 위반했다(Verify 51202932641). 이에 공통 CSS와 관련 생성물을 main으로 복원하고 관측된 시각 비교 장면에서만 stroke/fill 수정 및 배치 개선을 적용한다. 일반 KPI sparkline의 수정은 별도 렌더 계약 설계와 증거가 필요하다. 생성물과 고정 해시 게이트는 그대로 유지한다.

## 남은 작업을 실제 상태로 분류

| 범위 | 구현·자동 검증 | 남은 승인/격차 |
|---|---|---|
| EXP-01~03 | ERP/BI/IDE/API/AI 후보 및 기존 조립 경로, #118 회귀 통과 | 범용 공개 재료 조립/도메인 적합성 |
| EXP-04~06 | 그래프/시간축/공간 후보 및 좁은 화면 대안 | 실제 업무 데이터 시나리오, 목적별 시각 검토 |
| EXP-07~10 | 금융·회계·상거래·물류·학습·의료·채용·공공·창작·과학 후보 개선, #118 통과 | 도메인별 완결 페이지, 미감 승인 |
| EXP-11 | 12 등록 + 5 후보, 양 모드 실제 렌더 감사 | 다른 과업/팔레트/타입 검토, 후보 정식 등록 결정 |
| EXP-12~13 | 45 견본/40 요구/6 보드, 현재 Core 및 교차 채널·Studio 경로 | 22 task-candidate/15 related-only/3 gap은 역사적 매핑, 완성률 아님; 85 템플릿 전수 감사 미완료 |
| EXP-14 | 최신 main 자동 게이트 성공 | 실제 PNG 재검토, 모바일 실기기, 성능 실측·운영 smoke |

우선순위: P0 실제 발견 결함 및 회귀 검증 → P1 도메인별 실제 페이지 캡처(390/1280, light/dark, 정상+반례)와 Studio 비교/내보내기 → P1 실제 렌더 성능 재측정 및 iOS 실기기 → P2 공개 등록과 미지원 과업 우선순위 결정. 기존 모든 EXP 완료 체크를 일괄 승인하지 않는다. 다음 패키지의 근거 없이 신규 재료 수를 늘리지 않는다.
