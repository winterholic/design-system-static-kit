# EXP-00A · 기준선 대조 및 실제 조립 격차 1차 감사

- 기준 main: 4eb1f59e1480f58eefe61be0f9dd4204fae2c5af, 제품 기준 a3422174 (계획 문서 외 제품 변화 없음).
- 자료: [Coverage Manifest](../catalog-platform-upgrade/MATERIAL-COVERAGE.json), [실제 handoff 증거 인벤토리](../purpose-handoff-verified-routes.json), [감사 코드](../../../scripts/audit-purpose-handoffs.mjs), [레이아웃/배치 계약](../../../apps/web/features/platform/material-library.mjs).
- 방법: 커밋된 두 JSON의 purpose ID 전수 대조와 소스 읽기. 새 Core 호출·브라우저 테스트는 실행하지 않았다.

## 중요한 정정: 23개가 조립 불가능하다는 해석은 잘못이다

Manifest에는 102개 studioAssemblable 및 23개 no-studio-choice로 기록되나, 별도 handoff 증거는 125개 모두 적어도 하나의 명시적 Core 페이지 전달 및 Blueprint 재컴파일에 성공했다고 기록한다. 기준선의 125개 purpose ID와 증거 파일의 125개 ID는 정확히 일치한다(누락 0, 추가 0, 중복 0). 증거 SHA 365315d8566c0ba4bf0adec9b66fa3f4ea43f582, [run 48494895548](https://github.com/winterholic/design-system-static-kit/actions/runs/48494895548). 기본 선택 그대로 가능한지와 대체 visual/registered example/shell slot/single placement가 필요한지는 다르다. 기존 Manifest의 no-studio-choice는 이 대체 경로와 동일한 측정 기준이 아니며, 여기서 전시 전용으로 단정하지 않는다. 생성된 Manifest를 직접 고치지 않는다.

후속 [통합 감사 48727366078](https://github.com/winterholic/design-system-static-kit/actions/runs/48727366078)의 상태: completed/success, head 242351f641a5d8ac2be224298ba4af2e0bfbb36e. 로그의 요약: `2026-12-11T06:20:12.3675623Z {"purposeHandoffSummary":{"default":102,"same-visual-single":15,"different-visual-single":2,"registered-example-single":1,"shell-example-single":5,"blocked":0}}`. 이 기록 역시 최신 main에서 다시 실행한 측정은 아니다.

| 그룹 | 등록 | Manifest Studio | 명시적 경로 증거 |
|---|---:|---:|---:|
| button | 12 | 11 | 12 |
| card | 16 | 15 | 16 |
| feedback | 9 | 9 | 9 |
| form | 29 | 28 | 29 |
| info | 10 | 10 | 10 |
| media | 6 | 6 | 6 |
| mobile | 6 | 6 | 6 |
| navigation | 8 | 0 | 8 |
| overlay | 4 | 0 | 4 |
| table | 10 | 3 | 10 |
| work | 15 | 14 | 15 |

## Manifest에서 no-studio-choice로 남은 23개

모든 행은 독립 assembleComponents probe 통과 기록 및 별도 handoff 성공 ID 증거가 있다. 다음 단계에서는 기본 선택/명시 대안/실제 목적 배치/완성 페이지 조합/정확한 export를 분리 검증한다.

| ID | Manifest 상태 | 별도 handoff 기록 |
|---|---|---|
| purpose:button.fab | catalog-visible / no-studio-choice | 있음 |
| purpose:card.selection | catalog-visible / no-studio-choice | 있음 |
| purpose:form.group | catalog-visible / no-studio-choice | 있음 |
| purpose:navigation.bottom | catalog-visible / no-studio-choice | 있음 |
| purpose:navigation.collapsible-sidebar | catalog-visible / no-studio-choice | 있음 |
| purpose:navigation.command-menu | catalog-visible / no-studio-choice | 있음 |
| purpose:navigation.context-menu | catalog-visible / no-studio-choice | 있음 |
| purpose:navigation.drawer | catalog-visible / no-studio-choice | 있음 |
| purpose:navigation.sidebar | catalog-visible / no-studio-choice | 있음 |
| purpose:navigation.tabs | catalog-visible / no-studio-choice | 있음 |
| purpose:navigation.topbar | catalog-visible / no-studio-choice | 있음 |
| purpose:overlay.contextual-help | catalog-visible / no-studio-choice | 있음 |
| purpose:overlay.drawer | catalog-visible / no-studio-choice | 있음 |
| purpose:overlay.dropdown-menu | catalog-visible / no-studio-choice | 있음 |
| purpose:overlay.popover | catalog-visible / no-studio-choice | 있음 |
| purpose:table.analytic | catalog-visible / no-studio-choice | 있음 |
| purpose:table.business | catalog-visible / no-studio-choice | 있음 |
| purpose:table.dense | catalog-visible / no-studio-choice | 있음 |
| purpose:table.expandable | catalog-visible / no-studio-choice | 있음 |
| purpose:table.filterable | catalog-visible / no-studio-choice | 있음 |
| purpose:table.grouped | catalog-visible / no-studio-choice | 있음 |
| purpose:table.log-viewer | catalog-visible / no-studio-choice | 있음 |
| purpose:work.audit-log | catalog-visible / no-studio-choice | 있음 |

## 레이아웃 및 차트

레이아웃 24개 중 6개는 기존 page pattern 매핑. 나머지 18개는 부분 배치인지 페이지 패턴인지 재분류할 대상이다. 모든 부분 배치를 별도 page pattern으로 만드는 것을 목표로 삼지 않는다.

- layout:asymmetric-grid
- layout:bento
- layout:centered-hero
- layout:double-sidebar
- layout:equal-grid
- layout:form-layout
- layout:kpi-strip
- layout:masonry
- layout:master-detail
- layout:media-hero
- layout:mobile-stack
- layout:multi-step-form
- layout:sidebar-main
- layout:single-column
- layout:split-hero
- layout:sticky-action-layout
- layout:three-column
- layout:two-column

차트 44개는 Manifest catalog-visible 기록. 이것만으로 Studio 미지원이라고 판단하지 않는다. 실제 차트 조립·export 경로는 별도 probe로 확인한다.

## 다음 검증 / 신규 구현의 선행 조건

1. 기존 audit-purpose-handoffs를 재사용하여 최신 제품의 default/explicit alternatives/replay를 확인한다. 기존 gate를 약화하지 않는다. 이미 검증한 125개를 신규 기능 증가로 계산하지 않는다.
2. 기존 감사의 marker 존재/replay 판정과 실제 전체 페이지의 정확한 재료 배치, 콘텐츠, 인터랙션, export 바이트, 디자인 디테일은 다르다. EXP-01/02 파일럿은 대표 과업 단위로 이를 확인한다.
3. Manifest 생성기의 studioAssemblable/quality 의미를 확인하여 대체 경로 증거와 일치 여부를 명시한다. 정의 변경이 필요하면 W5가 계약/테스트/재생성을 처리한다. 의미를 섞거나 숫자를 임의로 갱신하지 않는다.
4. D02 ERP 대량 편집, D04 IDE 작업대, D05 API 콘솔을 첫 갭 조사 대상으로 삼는다. 공개 출처 조사와 현재 실제 조립 시도 후 신규 구조의 필요성을 판단한다.

EXP-00A는 부분 진행: 정적 증거 대조 완료, 최신 live probe와 시나리오 조립 감사는 미완료. EXP-00B/C 미착수. 아직 신규 재료·렌더러·UI 변경 없음.
