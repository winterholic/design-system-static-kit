# 컴포넌트 계약과 인벤토리

이 문서는 Track D의 기준 구현과 §6.2 전체 요구 207항목의 분류 기준이다. 현재 조립기에서 확인한 연결과 향후 구현 계획을 구분한다.

## 5계층

| 계층 | 의미 | 예 |
|---|---|---|
| Primitive | 아이콘·텍스트·장식처럼 더 작은 시각/상호작용 원자 | icon, label |
| Base | 재사용 가능한 독립 UI 컨트롤/표면 | Button, Input |
| Purpose | 업무 목적에 맞춘 완성형 단일 컴포넌트 | KPI Card, Search Form |
| Composite | 여러 컴포넌트를 엮은 동작 패턴 | Button Group, Bulk Action Toolbar |
| Page Section | 페이지 의미 구획과 배치 단위 | Dashboard Summary Section |

정의는 `COMPONENT_LAYERS`에 고정한다. 같은 재료의 색·외형·크기·밀도 값은 새 종류가 아니다. `countDistinctComponentTypes()`는 `componentType`을 기준으로 중복을 제거한다. 구조나 동작이 달라 별도 재료가 필요한 경우만 새 `componentType`을 부여한다.

## 계약 스키마

`src/platform/families/contracts.mjs`의 `defineComponentContract()`를 사용한다. 모든 등록 계약은 `validateComponentContracts()`를 통과해야 한다. `unsupported`에는 미지원 축별 `{value, reason}`을 쓴다. 빈 이유는 검증 오류다.

| 필드 | 작성 내용 |
|---|---|
| id, version, layer | 안정 ID, semver, 5계층 중 하나 |
| purpose, contexts, structure, slots | 목적·페이지 맥락·구조·슬롯 |
| props, content | 허용 입력과 콘텐츠 필드/필수 여부 |
| appearance, sizes, density, states, transitions | 외형·크기·밀도·상태와 전이 |
| events, tokens | 이벤트와 실제 참조 토큰 |
| parents, children, forbidden | 조립 호환성과 금지 조합/이유 |
| responsive, accessibility | breakpoint 동작, 역할·키보드·이름·터치 요구 |
| examples, usage | 렌더 가능한 입력 예와 사용 조건 |
| renderer, blueprint, tests | 모듈·export, Blueprint 필드 연결, 회귀 테스트 경로 |
| unsupported | 지원하지 않는 값과 이유 |

## 파일 배치와 등록

- 기존 기반 구현과 연결은 `src/platform/data/base-components.mjs`에 둔다. 재료 렌더러는 `src/materials/<name>.mjs`의 계약·순수 렌더러·스타일을 재사용한다.
- 목적/복합 계열은 `src/platform/families/<family>.mjs`에 정의하고 `definePurposeFamily()`로 렌더·구조를 둔다. 공통 스키마/검증기/초기 액션 계열 기준 구현은 `families/contracts.mjs`에 있다.
- 각 병렬 작업자는 자기 계열 파일과 테스트만 추가한다. 통합 시 담당자가 `families/index.mjs`에서 계열 배열을 한 번 등록한다. index 등록은 통합 단계에서 순차 처리해 병렬 편집 충돌을 없앤다.
- 조립 공개는 `src/service/platform-components.mjs`의 공통 서비스 경로를 사용한다. REST와 MCP는 `apps/web/lib/api/operations.mjs`, `mcp.mjs`의 얇은 스키마만 연결하며 독자 렌더링을 만들지 않는다. Blueprint 경로를 새로 열 때는 서비스 계약과 OpenAPI/MCP 입력 스키마, 왕복 테스트를 함께 추가한다.
- `families/visual.mjs`, `families/legacy-map.mjs`, 서비스 밖 UI는 Track D에서 수정하지 않는다.

## 등록 절차

1. 인벤토리 ID와 분류(독립/변형/복합), 기존 material 재사용 관계를 먼저 기록한다.
2. 실패하는 계약 테스트를 작성하고 RED를 확인한다.
3. 계열 렌더러/조립을 구현하고 최소 진입점 하나에서 실제 HTML을 생성한다.
4. 플랫폼 registry, 서비스 조립, Blueprint(지원할 때), REST/MCP, standalone export의 같은 결과를 검증한다.
5. 계약 검증기에서 전체 registry와 필수 필드를 검사한다. 출력 차이가 생기는 appearance/size/state 테스트를 둔다.
6. 데스크톱·모바일 Chromium 동작과 기존 출력 hash를 확인한 뒤 Material Coverage를 재생성한다.

## 테스트 템플릿

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateComponentContracts, ALL_COMPONENT_CONTRACTS} from '../src/platform/families/contracts.mjs';

test('registered component contracts are complete', () => {
  assert.deepEqual(validateComponentContracts(ALL_COMPONENT_CONTRACTS), []);
});

test('material variation changes rendered output', () => {
  const a = render({appearance: 'solid', size: 'md', state: 'default'});
  const b = render({appearance: 'ghost', size: 'xl', state: 'disabled'});
  assert.notEqual(a, b);
});
```

## A 계열(버튼·액션) 기준 구현

B~O 계열 작업자는 아래 A 구현을 그대로 따른다. 항목마다 등록 재료, Blueprint 사용법, 독립 시연이 한 줄로 이어져야 완료다.

| 요구 | 등록 재료(재료 질의로 조회) | Blueprint 사용 | 독립 시연 `actions` |
|---|---|---|---|
| Button | `base-component:button-control` | 트리 노드 `button-control` | `component:button` |
| Icon Button | `purpose:button.icon` | `materials.purposes` + 표지 노드 | `component:icon-button` |
| Link Button | `base-component:button-control` | 노드 `button-control`, `appearance: link` | `component:link-button` |
| Toggle Button | `purpose:button.toggle` | `materials.purposes` | `component:toggle-button` |
| Split Button | `purpose:button.split` | `materials.purposes` | `component:split-button` |
| Menu Button | `purpose:button.menu` | `materials.purposes` | `component:menu-button` |
| Floating Action Button | `purpose:button.fab` | `materials.purposes` | `component:floating-action-button` |
| Button Group | `component:actions` | 트리 노드 `actions` | `component:button-group` |
| Segmented Control | `base-component:tabs-control` | 노드 `tabs-control`, `appearance: segmented` | `component:segmented-control` |
| Copy Button | `purpose:button.copy` | `materials.purposes` | `component:copy-button` |
| Close Button | `purpose:button.close` | `materials.purposes` | `component:close-button` |
| Loading Action Button | `purpose:button.loading` | `materials.purposes` | `component:loading-action-button` |

- 이 표의 대응은 `ACTION_COMPONENTS[].materialId`와 `blueprint`에 코드로 있고 `tests/platform-family-contract.test.mjs`가 레지스트리 조회와 대조한다. `tests/platform-action-blueprint.test.mjs`가 12항목의 Blueprint 왕복(입력 Blueprint → 컴파일 → Core가 낸 마크업과 같은 출력, 같은 입력은 같은 바이트)과 재료 질의를 본다.
- Blueprint 사용법 `materials.purposes`는 조립 파이프라인(`assemblePage`)이 아니라 Blueprint를 직접 쓰는 경로다. 대시보드·랜딩 등 페이지 패턴의 슬롯은 `button-control`을 받는 칸이 없어 `assembleDesign`의 `components`로 버튼 계열 목적 패밀리를 놓을 수 없다(Track A의 페이지 슬롯 규칙). 이 제약은 해소하지 않았고, 버튼은 `materials.purposes`에 id를 적고 격자의 표지 노드(`metric`, label `platform-purpose-N`)를 두어 쓴다.
- `actions` 입력(`assembleComponents`의 독립 시연)은 시각 패밀리를 고르지 않는 기본 외형이다. 메뉴·복사·닫기·단일 선택의 구조와 런타임은 `src/platform/families/action.mjs`의 같은 조각을 목적 패밀리와 함께 쓴다.
- 런타임(`ACTION_RUNTIME`)은 문서 단위 위임 핸들러 한 벌이다. 메뉴(ArrowDown·방향키·Home·End·Escape, 닫을 때 트리거로 포커스 복귀), 복사(성공·실패 문구는 `role=status`), 닫기(`data-dismissible` 숨김), 단일 선택(`data-action-segmented`)을 맡는다. 이 재료를 쓴 출력에만 붙는다(`actionRuntimeFor`). 쓰지 않은 출력의 바이트는 바뀌지 않는다.
- 메뉴 버튼과 분할 버튼은 항목(`items`, 2~8개)이 필수다. 항목이 없으면 빈 팝업을 그리지 않고 요청 오류(`BAD_REQUEST`) 또는 컴파일 진단으로 거부한다.
- FAB의 화면 모서리 고정과 safe-area는 컴포넌트가 아니라 페이지 배치가 정한다(`unsupported.position`에 이유를 적었다).
- 같은 컴포넌트를 독립 시연 계약(`component:*`)과 목적 패밀리 계약이 모두 설명하므로 계약에 `componentType`을 두고 `countDistinctComponentTypes`가 한 종류로 센다. 현재 등록 계약은 165개, 고유 `componentType`은 145종이다. 목적·복합 패밀리 125개는 고유 출력 125개이며, 공통 목적 계약의 고유 종류는 120종(목적 100개/95종, 복합 25개/25종)이다. 색상·크기·밀도 값은 별도 종류로 세지 않는다.

목적 패밀리 수량의 정의가 다르므로 서로 바꿔 쓰지 않는다. `Manifest.summary.byKind.purpose-family`의 `registered`와 `distinctOutputs`는 각각 125이고, `COMPONENT_CONTRACTS`의 이 패밀리들에 대한 고유 `componentType`은 120이다. Manifest의 49개 `verified`와 76개 `catalog-visible`은 Studio 조립 검증 여부다. `catalog-visible`은 웹 카탈로그 노출까지만 확인됐고 `blockedBy: no-studio-choice`이므로 Studio 지원으로 해석하지 않는다.

§6.2 표는 생성 시 요구행의 §6.2 문자로 §6.4 계약 절을 연결하고, `materialIds`로 Manifest 재료행의 렌더러 진입점·실행 probe·출력 해시·blocker를 붙인다. 207행 전체가 Manifest 재료를 가리키며 `missing`은 0이다. 상태 집계는 `verified` 132, `catalog-visible` 74, `assemblable` 1이다. 카탈로그 노출만 된 행은 해당 재료의 Studio 선택 경로가 아직 확인되지 않은 상태로 남긴다.

목적 패밀리의 현재 125개 조립·출력 probe와 `distinctOutputs: 125`는 실제 출력이 각각 있다는 증거다. `tests/platform-family-purpose.test.mjs`는 목적×시각 패밀리의 슬롯 자식 구성 및 조립 결과를 확인하고, 목적 패밀리별 Blueprint 왕복은 별도 범위다. 기존 `tests/platform-action-blueprint.test.mjs`, `tests/platform-card-data-blueprint.test.mjs`, `tests/platform-info-media-blueprint.test.mjs`, `tests/platform-work-patterns-blueprint.test.mjs`, `tests/platform-commerce-blueprint.test.mjs`, `tests/platform-layout-blueprint.test.mjs`의 대상 범위만 왕복 증거로 인정한다. 등록 목적 패밀리 전체의 실제 페이지 슬롯 배치와 Blueprint 왕복이 전수 완료됐다는 증거는 없어 TASK-TRD-02는 Pending으로 유지한다.

## L 계열(레이아웃) 기준 구현

신규 L 부품 7종은 `assembleComponents({layouts})`의 실제 렌더 경로와 component contract를 가진다. 기존 트리 Blueprint 노드는 해당 부품을 대체하지 않는 레거시 연결이다. Stack·Container·Resizable Panel은 직렬화 가능한 `layouts` Blueprint 항목으로 왕복한다. 특히 `split` 트리 노드는 정적 분할만 그리므로 크기 조절은 직접 렌더 경로에서 제공한다.

| 요구 | 현재 재료 또는 직접 렌더 contract | Blueprint 연결 | 독립 시연 `layouts` |
|---|---|---|---|
| Stack | `component:stack` | `layouts` 항목 (`gap`, `align`, `items`) | `component:stack` |
| Responsive Grid | `layout:equal-grid`, `layout-primitive:flow` | 트리 노드 `grid` | `component:responsive-grid` |
| Container | `component:container` | `layouts` 항목 (`width`, `content`) | `component:container` |
| Center | `layout:centered-hero` | 노드 `hero`, `variant: centered` | `component:center` |
| Sticky Region | `layout:sticky-action-layout` | 트리 노드 `actions` | `component:sticky-region` |
| Scroll Area | `layout:master-detail` | 트리 노드 `master-detail` | `component:scroll-area` |
| Resizable Panel | `component:resizable-panel` | `layouts` 항목 (`direction`, `value`, `first`, `second`) | `component:resizable-panel` |

- Responsive Grid, Center, Sticky Region, Scroll Area는 E3의 동등 레이아웃 출력으로 의미를 확인한다. 재료별 출력은 각각 균등 격자 흐름, 가운데 정렬, 아래 고정 동작, 높이 제한 스크롤이다.
- Stack은 세로 흐름과 지정 간격·정렬을, Container는 좁은 폭·표준·넓은 폭·전체 폭 제약을 실제 CSS 출력에 반영한다.
- Resizable Panel은 `role="separator"` 핸들로 포인터와 키보드에서 크기를 바꾼다. 15~85% 범위를 지키고 `aria-valuenow` 및 패널 flex 폭을 함께 갱신하며 `kit-panel-resize` 이벤트를 발생시킨다. 런타임은 Resizable Panel을 요청한 조립 출력에만 들어간다.
- Track F·G Studio 및 조립 제약: 기존 Studio 조립기(`assembleDesign`)의 페이지 슬롯은 허용된 부품 유형만 받는다. 신규 일곱 렌더러는 `assembleComponents`의 `layouts` 옵션으로 실제 렌더된다. Blueprint JSON 왕복 시험은 Stack·Container·Resizable Panel 입력과 결정론적 출력이 보존되는지 확인한다.

## N 계열(커머스 패턴) 기준 구현

REQUEST §6.2 N의 커머스 패턴 11항목의 등록 재료, Blueprint 사용법, 독립 시연 대응은 아래와 같다.

| 요구 | 등록 재료(재료 질의로 조회) | Blueprint 사용 | 독립 시연 `commerce` |
|---|---|---|---|
| Product Grid | `component:grid` | 트리 노드 `grid` | `component:product-grid` |
| Product Detail Summary | `component:buy-box` | 트리 노드 `buy-box` | `component:buy-box` |
| Product Variant Selector | `component:buy-box` (part-of) | `buy-box` 노드 내 `variants` 필드 | `component:product-variant-selector` |
| Quantity Selector | `base-component:input-control` | 트리 노드 `input-control` (type: number) | `component:quantity-selector` |
| Price Display | `component:buy-box` | 트리 노드 `buy-box` | `component:price-display` |
| Discount Display | `purpose:card.product` | 트리 노드 `card` | `component:discount-display` |
| Cart Item | `component:summary` | 트리 노드 `summary` | `component:cart-item` |
| Cart Summary | `component:summary` | 트리 노드 `summary` | `component:cart-summary` |
| Checkout Summary | `component:summary` | 트리 노드 `summary` | `component:checkout-summary` |
| Order Status | `component:steps` | 트리 노드 `steps` | `component:order-status` |
| Review Summary | `component:reviews` | 트리 노드 `reviews` | `component:review-summary` |

- 이 대응은 `COMMERCE_COMPONENTS[].materialId`와 `blueprint`에 코드로 있으며 `tests/platform-family-contract.test.mjs`가 레지스트리 조회와 대조한다. `tests/platform-commerce-blueprint.test.mjs`가 11항목의 Blueprint 왕복(입력 Blueprint → 컴파일 → Core 마크업과 동일한 바이트 일치)과 단독 렌더를 검증한다.
- `Product Variant Selector`는 독립 컴포넌트가 아닌 `Product Detail Summary(Buy Box)` 내의 part-of 복합 패턴이다. 렌더 시 첫 번째 옵션의 `checked` 속성을 보장하고 라디오 상태 전이를 지원하여 필수 선택 경로를 실질적으로 충족한다.
- 독립 시연(`assembleComponents`의 `commerce` 입력)은 Core, REST(`/api/v1/platform/assemble-components`), MCP(`assemble_components`) 전 채널에서 동일한 스키마와 동일 바이트 출력을 보장한다(`tests/platform-service-commerce-channels.test.mjs`).
- 런타임(`COMMERCE_COMPONENT_RUNTIME`)은 수량 조절기의 증감 버튼 및 입력 경계선 `disabled` 상태 토글, 카트 아이템의 삭제(`data-cart-item-remove`, dismiss 숨김 및 이벤트 발행)를 처리한다. CSS에 `.kit-cart-item[hidden]{display:none!important}`를 두어 display 충돌을 방지한다.
- 커머스 11종은 독립 시연 계약에 등록돼 있다. 현재 전체 계약 수량은 위 공통 기준과 같이 집계한다.

## J 계열(정보 표시) 및 K 계열(미디어·콘텐츠) 구현

J(15항목)와 K(12항목)는 플랫폼 공통 컴포넌트 계약(DEC-011, DEC-013)을 따르며, 기존 시스템 재료 11종과 신규 목적 패밀리 16종(총 27항목)으로 구성된다.

### J 계열 (정보 표시 15항목)
- 기존 재료 매핑 5종: Badge(`component:tags`, `variant=badges`), Chip(`component:tags`, `variant=chips`), Filter Chip(`purpose:form.filter`, `chips=toggles`), Tag(`component:tags`, `variant=outline`), Divider(`component:divider`). 이 값들은 설계 레지스트리 재료와 2.4.0 Blueprint 노드 렌더 출력으로 대조한다.
- 신규 목적 패밀리 10종:
  - `purpose:info.status-badge`: 상태별 시각 배지
  - `purpose:info.avatar`: 단일 사용자 아바타 (이미지, 이니셜, fallback)
  - `purpose:info.avatar-group`: 다중 아바타 그룹 및 초과 카운트 표시
  - `purpose:info.accordion`: 다중 구획 접기/펼치기 및 키보드 탐색 (`INFO_MEDIA_RUNTIME`)
  - `purpose:info.collapsible`: 단일 섹션 토글 패널 (`INFO_MEDIA_RUNTIME`)
  - `purpose:info.counter`: 수치 및 카운터 표시
  - `purpose:info.notification-indicator`: 알림 점 및 카운트 배지
  - `purpose:info.keyboard-shortcut`: 단축키 조합 시각화 (`<kbd>`)
  - `purpose:info.metadata-row`: 라벨-값 메타데이터 행
  - `purpose:info.stat-comparison`: 지표 비교 및 증감 트렌드

### K 계열 (미디어 및 콘텐츠 12항목)
- 기존 재료 매핑 6종: Image(`component:media`, `kind=photo`), Media Frame(6개 `media:*` 스타일 재료), Gallery(`component:gallery`), Video Frame(`component:media`, `kind=video`), Quote(`component:quote`), Rich Text Content(`component:prose`). Blueprint 노드 출력 또는 스타일 재료 조립 출력으로 실제 역할을 확인한다.
- 신규 목적 패밀리 6종:
  - `purpose:media.responsive-image`: 컨테이너 폭과 비율에 맞춰 표시하는 반응형 이미지
  - `purpose:media.carousel`: 인터랙티브 슬라이더 및 인디케이터 (`INFO_MEDIA_RUNTIME`)
  - `purpose:media.audio-player`: 시맨틱 오디오 플레이어 UI 및 컨트롤
  - `purpose:media.file-preview`: 파일 형식별 미리보기 및 다운로드 정보
  - `purpose:media.image-comparison`: 전후 비교 슬라이더 및 시각 차이 확인 (`INFO_MEDIA_RUNTIME`)
  - `purpose:media.figure-caption`: 시맨틱 캡션 포함 미디어 피규어 (`<figure>`, `<figcaption>`)

### 런타임 및 접근성 계약
- 인터랙션 5종(`accordion`, `collapsible`, `carousel`, `audio-player`, `image-comparison`)과 이미지 실패 대체 표시 2종(`avatar`, `avatar-group`)은 `INFO_MEDIA_RUNTIME`을 통해 필요한 경우에만 동적으로 주입된다.
- WAI-ARIA 명세 준수: `aria-expanded`, `aria-controls`, `role="region"`, `role="group"`, `aria-roledescription="slide"`, `aria-valuenow` 등을 철저히 검증한다.
- J·K 27개 요구 행은 Manifest coverage와 각 실제 렌더 경로를 모두 확인한다. 신규 목적 패밀리 16종은 `materials.purposes` Blueprint 왕복, 기존 컴포넌트 노드는 트리 노드 Blueprint, 미디어 프레임은 스타일 재료 조립으로 확인한다.
- Studio 선택지(`blockedBy: no-studio-choice`)는 Track F 소유이므로 카탈로그 노출(`catalog-visible`) 상태로 관리된다.

### 분류 보정(독립 148 · 변형 37 · 복합 22)

분류의 원천은 `src/platform/families/inventory.mjs`이고, 아래 표는 `node docs/platform/evidence/components/build.mjs`가 이 분류와 Manifest에서 만든다. 손으로 고치지 않는다. `tests/platform-family-inventory.test.mjs`가 요구 목록, Manifest, 이 표의 일치를 본다.

처음 분류(독립 151 · 변형 35 · 복합 21)에서 근거가 있는 다섯 행을 고쳤고, E·H·I 독립 검증(D2V)에서 한 행을 더 고쳤다.

| 행 | 이전 | 현재 | 근거 |
|---|---|---|---|
| Phone Input, URL Input | 독립 재료 | 변형 | 같은 입력 칸의 kind 값이다. Email·Password·Number Input은 변형인데 둘만 독립으로 두면 같은 기준이 갈렸다. |
| KPI Card | 복합 패턴 | 독립 재료 | REQUEST §6.1이 `Card Surface → KPI Card → KPI Grid → Dashboard Summary Section`으로 KPI Card를 목적 컴포넌트 한 칸으로 둔다. |
| Dashboard KPI Grid | 독립 재료 | 복합 패턴 | 같은 예시에서 KPI Grid는 KPI Card를 묶은 패턴이다. 독립 검토가 지적했다. |
| Bulk Action Toolbar | 변형 | 복합 패턴 | REQUEST §6.1이 `Button → Icon Button → Button Group → Bulk Action Toolbar`로 버튼을 묶은 패턴 쪽에 둔다. 현재 Manifest는 표 툴바(`purpose:table.business`)의 변형으로 충족하지만 분류는 요구 문서의 구조를 따른다. |
| Inline Error | 독립 재료 | 변형 | 이전 매핑 `purpose:feedback.error`는 화면 위 배너·대화상자의 오류 안내라 Banner·Error State와 같은 자리다. 입력 칸 곁에 붙는 오류 문구는 `base-component:input-control`의 `state: error`(aria-invalid, aria-describedby로 이어진 live 문구)다. |

경계가 모호한 나머지 행(예: Filterable Table, Collapsible Sidebar, List Item)은 바꾸지 않았다. 그 행을 구현하는 계열 작업자가 구조를 보고 정한다.

## §6.2 207항목 분류표

direct는 기반/목적 재료로 바로 충족, variant는 같은 재료의 외형·동작 변형, part-of는 상위 패턴 안의 일부로 표현한다. 복합 구조가 명확한 업무·커머스·모바일 항목은 coverage가 아직 missing이어도 복합 패턴으로 분류했다. 미구현 상태는 그대로 보존했다. coverage와 상태는 Manifest가 있는 그대로다(A 계열은 12/12가 missing이 아니다. 상태가 `catalog-visible`인 항목은 Studio 선택지가 없어 `verified`로 오르지 못한 것이고, `blockedBy: no-studio-choice`다).

<!-- inventory-table:begin -->
집계: 독립 재료 126 · 변형 40 · 복합 패턴 41 = 207개 요구행. 현재 Manifest missing: 0.

| 요구 ID | 이름 | §6.4 기준 | 분류 | 현재 coverage | 상태 | 기존 재료 ID | renderer · 실행 증거 |
|---|---|---|---|---|---|---|---|
| `req:comp:a-01-button` | Button | §6.4 Button | 독립 재료 | direct | verified | base-component:button-control | base-component:button-control: src/materials/button.mjs#renderButton; probe OK: compileBlueprint(isolated) via component:button-control; hash 1d2c9772abfc6a28 |
| `req:comp:a-02-icon-button` | Icon Button | §6.4 Button | 변형 | direct | catalog-visible | purpose:button.icon | purpose:button.icon: src/platform/families/button.mjs#renderButtonIcon; probe OK: assembleComponents; hash c08c574e044a6381; blockedBy no-studio-choice |
| `req:comp:a-03-link-button` | Link Button | §6.4 Button | 변형 | variant | verified | base-component:button-control | base-component:button-control: src/materials/button.mjs#renderButton; probe OK: compileBlueprint(isolated) via component:button-control; hash 1d2c9772abfc6a28 |
| `req:comp:a-04-toggle-button` | Toggle Button | §6.4 Button | 변형 | direct | catalog-visible | purpose:button.toggle | purpose:button.toggle: src/platform/families/button.mjs#renderButtonToggle; probe OK: assembleComponents; hash 6524db73c5ea85a0; blockedBy no-studio-choice |
| `req:comp:a-05-split-button` | Split Button | §6.4 Button | 복합 패턴 | direct | catalog-visible | purpose:button.split | purpose:button.split: src/platform/families/button.mjs#renderButtonSplit; probe OK: assembleComponents; hash b9782a4fee5ed392; blockedBy no-studio-choice |
| `req:comp:a-06-menu-button` | Menu Button | §6.4 Button | 복합 패턴 | direct | catalog-visible | purpose:button.menu | purpose:button.menu: src/platform/families/button.mjs#renderButtonMenu; probe OK: assembleComponents; hash 3febaa8458f43011; blockedBy no-studio-choice |
| `req:comp:a-07-floating-action-button` | Floating Action Button | §6.4 Button | 변형 | direct | catalog-visible | purpose:button.fab | purpose:button.fab: src/platform/families/button.mjs#renderButtonFab; probe OK: assembleComponents; hash e9681444482eecd1; blockedBy no-studio-choice |
| `req:comp:a-08-button-group` | Button Group | §6.4 Button | 복합 패턴 | direct | verified | component:actions | component:actions: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 7b137c0586a76be1 |
| `req:comp:a-09-segmented-control` | Segmented Control | §6.4 Button | 변형 | variant | verified | base-component:tabs-control | base-component:tabs-control: src/materials/tabs.mjs#renderTabs; probe OK: compileBlueprint(isolated) via component:tabs-control; hash e08d3737f5b85896 |
| `req:comp:a-10-copy-button` | Copy Button | §6.4 Button | 변형 | direct | catalog-visible | purpose:button.copy | purpose:button.copy: src/platform/families/button.mjs#renderButtonCopy; probe OK: assembleComponents; hash 92037656ae261c1b; blockedBy no-studio-choice |
| `req:comp:a-11-close-button` | Close Button | §6.4 Button | 변형 | direct | catalog-visible | purpose:button.close | purpose:button.close: src/platform/families/button.mjs#renderButtonClose; probe OK: assembleComponents; hash 44b94f3a8c94bbbe; blockedBy no-studio-choice |
| `req:comp:a-12-loading-action-button` | Loading Action Button | §6.4 Button | 변형 | direct | catalog-visible | purpose:button.loading | purpose:button.loading: src/platform/families/button.mjs#renderButtonLoading; probe OK: assembleComponents; hash 017add570f6f99ed; blockedBy no-studio-choice |
| `req:comp:b-01-text-input` | Text Input | §6.4 Input | 독립 재료 | direct | verified | base-component:input-control | base-component:input-control: src/materials/input.mjs#renderInput; probe OK: compileBlueprint(isolated) via component:input-control; hash 690355962d62b2a8 |
| `req:comp:b-02-textarea` | Textarea | §6.4 Input | 변형 | variant | verified | base-component:input-control | base-component:input-control: src/materials/input.mjs#renderInput; probe OK: compileBlueprint(isolated) via component:input-control; hash 690355962d62b2a8 |
| `req:comp:b-03-search-input` | Search Input | §6.4 Input | 독립 재료 | direct | catalog-visible | purpose:form.search | purpose:form.search: src/platform/families/form.mjs#renderFormSearch; probe OK: assembleComponents; hash dc222f21134e23c9; blockedBy no-studio-choice |
| `req:comp:b-04-password-input` | Password Input | §6.4 Input | 변형 | variant | verified | base-component:input-control | base-component:input-control: src/materials/input.mjs#renderInput; probe OK: compileBlueprint(isolated) via component:input-control; hash 690355962d62b2a8 |
| `req:comp:b-05-number-input` | Number Input | §6.4 Input | 변형 | variant | verified | base-component:input-control | base-component:input-control: src/materials/input.mjs#renderInput; probe OK: compileBlueprint(isolated) via component:input-control; hash 690355962d62b2a8 |
| `req:comp:b-06-currency-input` | Currency Input | §6.4 Input | 독립 재료 | direct | catalog-visible | purpose:form.currency | purpose:form.currency: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash bb84c61d91808776; blockedBy no-studio-choice |
| `req:comp:b-07-email-input` | Email Input | §6.4 Input | 변형 | variant | verified | base-component:input-control | base-component:input-control: src/materials/input.mjs#renderInput; probe OK: compileBlueprint(isolated) via component:input-control; hash 690355962d62b2a8 |
| `req:comp:b-08-phone-input` | Phone Input | §6.4 Input | 변형 | variant | catalog-visible | purpose:form.input-kind | purpose:form.input-kind: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 8499363022eb86cb; blockedBy no-studio-choice |
| `req:comp:b-09-url-input` | URL Input | §6.4 Input | 변형 | variant | catalog-visible | purpose:form.input-kind | purpose:form.input-kind: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 8499363022eb86cb; blockedBy no-studio-choice |
| `req:comp:b-10-otp-input` | OTP Input | §6.4 Input | 독립 재료 | direct | catalog-visible | purpose:form.otp | purpose:form.otp: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 12d383ad60b9f4f2; blockedBy no-studio-choice |
| `req:comp:b-11-tag-input` | Tag Input | §6.4 Input | 독립 재료 | direct | catalog-visible | purpose:form.tags | purpose:form.tags: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 678f19e263c84559; blockedBy no-studio-choice |
| `req:comp:b-12-file-input` | File Input | §6.4 Input | 독립 재료 | direct | catalog-visible | purpose:form.file | purpose:form.file: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 4aa10b45cab021ab; blockedBy no-studio-choice |
| `req:comp:b-13-drag-and-drop-upload` | Drag-and-drop Upload | §6.4 Input | 독립 재료 | direct | catalog-visible | purpose:form.upload | purpose:form.upload: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash e15f4d33fe6818e8; blockedBy no-studio-choice |
| `req:comp:b-14-input-group` | Input Group | §6.4 Input | 독립 재료 | direct | catalog-visible | purpose:form.group | purpose:form.group: src/platform/families/form.mjs#renderFormGroup; probe OK: assembleComponents; hash 2af190847ee1055c; blockedBy no-studio-choice |
| `req:comp:c-01-select` | Select | §6.4 Select / Combobox | 독립 재료 | direct | verified | base-component:select-control | base-component:select-control: src/materials/select.mjs#renderSelectControl; probe OK: compileBlueprint(isolated) via component:select-control; hash ac121a4ae58e572d |
| `req:comp:c-02-searchable-select` | Searchable Select | §6.4 Select / Combobox | 변형 | variant | verified | base-component:select-control | base-component:select-control: src/materials/select.mjs#renderSelectControl; probe OK: compileBlueprint(isolated) via component:select-control; hash ac121a4ae58e572d |
| `req:comp:c-03-combobox` | Combobox | §6.4 Select / Combobox | 변형 | variant | verified | base-component:select-control | base-component:select-control: src/materials/select.mjs#renderSelectControl; probe OK: compileBlueprint(isolated) via component:select-control; hash ac121a4ae58e572d |
| `req:comp:c-04-multi-select` | Multi-select | §6.4 Select / Combobox | 변형 | variant | verified | base-component:select-control | base-component:select-control: src/materials/select.mjs#renderSelectControl; probe OK: compileBlueprint(isolated) via component:select-control; hash ac121a4ae58e572d |
| `req:comp:c-05-grouped-select` | Grouped Select | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.grouped-select | purpose:form.grouped-select: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 1a2718bb26ba58a0; blockedBy no-studio-choice |
| `req:comp:c-06-radio` | Radio | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.radio | purpose:form.radio: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 9f92c436da9222c1; blockedBy no-studio-choice |
| `req:comp:c-07-radio-group` | Radio Group | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.radio-group | purpose:form.radio-group: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 6c257981ac5df978; blockedBy no-studio-choice |
| `req:comp:c-08-radio-card` | Radio Card | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.radio-card | purpose:form.radio-card: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 843b1fa59e7261cd; blockedBy no-studio-choice |
| `req:comp:c-09-checkbox` | Checkbox | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.checkbox | purpose:form.checkbox: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 0625cbb0d13339fc; blockedBy no-studio-choice |
| `req:comp:c-10-checkbox-group` | Checkbox Group | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.checkbox-group | purpose:form.checkbox-group: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 49f30c4fd283aaba; blockedBy no-studio-choice |
| `req:comp:c-11-switch` | Switch | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.switch | purpose:form.switch: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 352f8d77b2d03765; blockedBy no-studio-choice |
| `req:comp:c-12-slider` | Slider | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.slider | purpose:form.slider: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash c533d069951c57f8; blockedBy no-studio-choice |
| `req:comp:c-13-range-slider` | Range Slider | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.range-slider | purpose:form.range-slider: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 51d1d5b09800db0e; blockedBy no-studio-choice |
| `req:comp:c-14-rating` | Rating | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.rating | purpose:form.rating: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 94838248605966e0; blockedBy no-studio-choice |
| `req:comp:c-15-color-picker` | Color Picker | §6.4 Select / Combobox | 독립 재료 | direct | catalog-visible | purpose:form.color | purpose:form.color: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash f75c9a18592c6a64; blockedBy no-studio-choice |
| `req:comp:d-01-calendar` | Calendar | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:calendar | component:calendar: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 0c6866655e5d1a71 |
| `req:comp:d-02-date-picker` | Date Picker | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:form.date | purpose:form.date: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash cb10dbc726a9cde2; blockedBy no-studio-choice |
| `req:comp:d-03-date-range-picker` | Date Range Picker | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:form.date-range | purpose:form.date-range: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash e47e54b2a7fdcd94; blockedBy no-studio-choice |
| `req:comp:d-04-time-picker` | Time Picker | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:form.time | purpose:form.time: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash fc9a5ffe1f5036a7; blockedBy no-studio-choice |
| `req:comp:d-05-datetime-picker` | DateTime Picker | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:form.datetime | purpose:form.datetime: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 33ba7e38a35e8453; blockedBy no-studio-choice |
| `req:comp:d-06-month-picker` | Month Picker | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:form.month | purpose:form.month: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 182ef0773b0dbd31; blockedBy no-studio-choice |
| `req:comp:d-07-week-picker` | Week Picker | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:form.week | purpose:form.week: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash b5dcfb03e12fb0fd; blockedBy no-studio-choice |
| `req:comp:d-08-schedule-selector` | Schedule Selector | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:form.schedule | purpose:form.schedule: src/platform/families/form-controls.mjs#renderFormControl; probe OK: assembleComponents; hash 3c5c972f70b5b874; blockedBy no-studio-choice |
| `req:comp:e-01-navbar` | Navbar | §6.4 Navigation | 독립 재료 | direct | verified | base-component:navigation-menu | base-component:navigation-menu: src/materials/navigation.mjs#renderNavigation; probe OK: compileBlueprint(isolated) via component:navigation-menu; hash 8908cc2f240e9ace |
| `req:comp:e-02-sidebar` | Sidebar | §6.4 Navigation | 독립 재료 | direct | catalog-visible | purpose:navigation.sidebar | purpose:navigation.sidebar: src/platform/families/navigation.mjs#renderNavigationSidebar; probe OK: assembleComponents; hash 197de0b4beff4ec3; blockedBy no-studio-choice |
| `req:comp:e-03-collapsible-sidebar` | Collapsible Sidebar | §6.4 Navigation | 독립 재료 | direct | catalog-visible | purpose:navigation.collapsible-sidebar | purpose:navigation.collapsible-sidebar: src/platform/families/ehi.mjs#renderCollapsibleSidebar; probe OK: assembleComponents; hash 42c4e62693994660; blockedBy no-studio-choice |
| `req:comp:e-04-breadcrumb` | Breadcrumb | §6.4 Navigation | 독립 재료 | direct | verified | component:breadcrumb | component:breadcrumb: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash d3d760e5cdf74472 |
| `req:comp:e-05-tabs` | Tabs | §6.4 Navigation | 독립 재료 | direct | verified | base-component:tabs-control | base-component:tabs-control: src/materials/tabs.mjs#renderTabs; probe OK: compileBlueprint(isolated) via component:tabs-control; hash e08d3737f5b85896 |
| `req:comp:e-06-vertical-tabs` | Vertical Tabs | §6.4 Navigation | 변형 | variant | verified | base-component:tabs-control | base-component:tabs-control: src/materials/tabs.mjs#renderTabs; probe OK: compileBlueprint(isolated) via component:tabs-control; hash e08d3737f5b85896 |
| `req:comp:e-07-underline-tabs` | Underline Tabs | §6.4 Navigation | 변형 | variant | verified | base-component:tabs-control | base-component:tabs-control: src/materials/tabs.mjs#renderTabs; probe OK: compileBlueprint(isolated) via component:tabs-control; hash e08d3737f5b85896 |
| `req:comp:e-08-stepper` | Stepper | §6.4 Navigation | 독립 재료 | direct | verified | component:stepper | component:stepper: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 5c82d5ac8559ba34 |
| `req:comp:e-09-pagination` | Pagination | §6.4 Navigation | 독립 재료 | direct | verified | component:pagination | component:pagination: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 8569def163863c49 |
| `req:comp:e-10-bottom-navigation` | Bottom Navigation | §6.4 Navigation | 독립 재료 | direct | catalog-visible | purpose:navigation.bottom | purpose:navigation.bottom: src/platform/families/navigation.mjs#renderNavigationBottom; probe OK: assembleComponents; hash 3ab2c19b4ed8df2e; blockedBy no-studio-choice |
| `req:comp:e-11-navigation-drawer` | Navigation Drawer | §6.4 Navigation | 독립 재료 | direct | catalog-visible | purpose:navigation.drawer | purpose:navigation.drawer: src/platform/families/ehi.mjs#renderNavigationDrawer; probe OK: assembleComponents; hash 9c3b01ce21d85e74; blockedBy no-studio-choice |
| `req:comp:e-12-table-of-contents` | Table of Contents | §6.4 Navigation | 독립 재료 | direct | verified | component:toc | component:toc: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(template:docs-reference); hash d07c42eb12a1c601 |
| `req:comp:e-13-command-menu` | Command Menu | §6.4 Navigation | 독립 재료 | direct | catalog-visible | purpose:navigation.command-menu | purpose:navigation.command-menu: src/platform/families/ehi.mjs#renderCommandMenu; probe OK: assembleComponents; hash dba54f683594ada6; blockedBy no-studio-choice |
| `req:comp:e-14-context-menu` | Context Menu | §6.4 Navigation | 독립 재료 | direct | catalog-visible | purpose:navigation.context-menu | purpose:navigation.context-menu: src/platform/families/ehi.mjs#renderContextMenu; probe OK: assembleComponents; hash db0e91f26dd6e6c6; blockedBy no-studio-choice |
| `req:comp:f-01-basic-card` | Basic Card | §6.4 Card | 독립 재료 | direct | verified | base-component:card-surface | base-component:card-surface: src/materials/card.mjs#renderCard; probe OK: compileBlueprint(isolated) via component:card-surface; hash 97baf59ff4033d5e |
| `req:comp:f-02-feature-card` | Feature Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.feature | purpose:card.feature: src/platform/families/card.mjs#renderCardFeature; probe OK: assembleComponents; hash ecee3f52d52fc8ea |
| `req:comp:f-03-kpi-card` | KPI Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.kpi | purpose:card.kpi: src/platform/families/card.mjs#renderCardKpi; probe OK: assembleComponents; hash 8de5019fe8bf8d17 |
| `req:comp:f-04-statistic-card` | Statistic Card | §6.4 Card | 독립 재료 | direct | verified | component:metric | component:metric: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 7eb60623ab48bee8 |
| `req:comp:f-05-metric-trend-card` | Metric Trend Card | §6.4 Card | 변형 | variant | verified | purpose:card.kpi | purpose:card.kpi: src/platform/families/card.mjs#renderCardKpi; probe OK: assembleComponents; hash 8de5019fe8bf8d17 |
| `req:comp:f-06-product-card` | Product Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.product | purpose:card.product: src/platform/families/card.mjs#renderCardProduct; probe OK: assembleComponents; hash 423c05d766446480 |
| `req:comp:f-07-product-comparison-card` | Product Comparison Card | §6.4 Card | 복합 패턴 | direct | verified | purpose:card.comparison | purpose:card.comparison: src/platform/families/card-extra.mjs#renderCardComparison; probe OK: assembleComponents; hash eac8ad4649b2c2a1 |
| `req:comp:f-08-profile-card` | Profile Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.profile | purpose:card.profile: src/platform/families/card.mjs#renderCardProfile; probe OK: assembleComponents; hash 1e094e01ecd01786 |
| `req:comp:f-09-team-member-card` | Team Member Card | §6.4 Card | 독립 재료 | direct | verified | component:team | component:team: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 006dbf743c2df0ac |
| `req:comp:f-10-article-card` | Article Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.article | purpose:card.article: src/platform/families/card.mjs#renderCardArticle; probe OK: assembleComponents; hash 44c9b046caadea29 |
| `req:comp:f-11-media-card` | Media Card | §6.4 Card | 변형 | variant | verified | component:card | component:card: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 40cc9cf2a091fde0 |
| `req:comp:f-12-pricing-card` | Pricing Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.pricing | purpose:card.pricing: src/platform/families/card.mjs#renderCardPricing; probe OK: assembleComponents; hash b7b591f1e76c73e2 |
| `req:comp:f-13-plan-card` | Plan Card | §6.4 Card | 독립 재료 | direct | assemblable | component:plan | component:plan: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(template:saas-landing); hash 5c28313d65fe3801; blockedBy no-verification-evidence |
| `req:comp:f-14-notification-card` | Notification Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.notification | purpose:card.notification: src/platform/families/card-extra.mjs#renderCardNotification; probe OK: assembleComponents; hash 01f2b6ba3dd3b7e6 |
| `req:comp:f-15-activity-card` | Activity Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.activity | purpose:card.activity: src/platform/families/card-extra.mjs#renderCardActivity; probe OK: assembleComponents; hash b63f7ce45c804c28 |
| `req:comp:f-16-settings-card` | Settings Card | §6.4 Card | 변형 | variant | catalog-visible | purpose:form.settings | purpose:form.settings: src/platform/families/form.mjs#renderFormSettings; probe OK: assembleComponents; hash d2a0e826b590b2ba; blockedBy no-studio-choice |
| `req:comp:f-17-integration-card` | Integration Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.integration | purpose:card.integration: src/platform/families/card-extra.mjs#renderCardIntegration; probe OK: assembleComponents; hash 1f4215663bc98f57 |
| `req:comp:f-18-review-card` | Review Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.review | purpose:card.review: src/platform/families/card-extra.mjs#renderCardReview; probe OK: assembleComponents; hash 8bc03c450364e9f8 |
| `req:comp:f-19-testimonial-card` | Testimonial Card | §6.4 Card | 독립 재료 | direct | verified | component:quote | component:quote: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash b5e19bd7c5f453d8 |
| `req:comp:f-20-interactive-selection-card` | Interactive Selection Card | §6.4 Card | 독립 재료 | direct | catalog-visible | purpose:card.selection | purpose:card.selection: src/platform/families/card-extra.mjs#renderCardSelection; probe OK: assembleComponents; hash 3568efb7d932e7e3; blockedBy no-studio-choice |
| `req:comp:f-21-dashboard-widget-card` | Dashboard Widget Card | §6.4 Card | 복합 패턴 | direct | verified | purpose:card.dashboard-widget | purpose:card.dashboard-widget: src/platform/families/card-extra.mjs#renderCardDashboardWidget; probe OK: assembleComponents; hash 5da004ade35541d6 |
| `req:comp:f-22-financial-asset-card` | Financial Asset Card | §6.4 Card | 독립 재료 | direct | verified | purpose:card.financial-asset | purpose:card.financial-asset: src/platform/families/card-extra.mjs#renderCardFinancialAsset; probe OK: assembleComponents; hash 8181c74a134a0ad9 |
| `req:comp:g-01-basic-table` | Basic Table | §6.4 Table | 독립 재료 | direct | verified | base-component:data-table | base-component:data-table: src/materials/table.mjs#renderDataTable; probe OK: compileBlueprint(isolated) via component:data-table; hash 1f9c93da542ae4f4 |
| `req:comp:g-02-data-table` | Data Table | §6.4 Table | 독립 재료 | direct | catalog-visible | purpose:table.business | purpose:table.business: src/platform/families/table.mjs#renderTableBusiness; probe OK: assembleComponents; hash 817525284636647c; blockedBy no-studio-choice |
| `req:comp:g-03-sortable-table` | Sortable Table | §6.4 Table | 변형 | variant | verified | base-component:data-table | base-component:data-table: src/materials/table.mjs#renderDataTable; probe OK: compileBlueprint(isolated) via component:data-table; hash 1f9c93da542ae4f4 |
| `req:comp:g-04-filterable-table` | Filterable Table | §6.4 Table | 독립 재료 | direct | catalog-visible | purpose:table.filterable | purpose:table.filterable: src/platform/families/data-display.mjs#renderFilterable; probe OK: assembleComponents; hash c52ced102a8a7e76; blockedBy no-studio-choice |
| `req:comp:g-05-selectable-table` | Selectable Table | §6.4 Table | 변형 | variant | verified | base-component:data-table | base-component:data-table: src/materials/table.mjs#renderDataTable; probe OK: compileBlueprint(isolated) via component:data-table; hash 1f9c93da542ae4f4 |
| `req:comp:g-06-expandable-row-table` | Expandable Row Table | §6.4 Table | 독립 재료 | direct | catalog-visible | purpose:table.expandable | purpose:table.expandable: src/platform/families/data-display.mjs#renderExpandable; probe OK: assembleComponents; hash 37dd3282c00471fb; blockedBy no-studio-choice |
| `req:comp:g-07-grouped-table` | Grouped Table | §6.4 Table | 독립 재료 | direct | catalog-visible | purpose:table.grouped | purpose:table.grouped: src/platform/families/data-display.mjs#renderGrouped; probe OK: assembleComponents; hash 1f9644a296c0264e; blockedBy no-studio-choice |
| `req:comp:g-08-dense-table` | Dense Table | §6.4 Table | 독립 재료 | direct | catalog-visible | purpose:table.dense | purpose:table.dense: src/platform/families/table.mjs#renderTableDense; probe OK: assembleComponents; hash 2498c30e815768dd; blockedBy no-studio-choice |
| `req:comp:g-09-description-list` | Description List | §6.4 Table | 독립 재료 | direct | verified | component:properties | component:properties: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash c55e5d4262c0e8d2 |
| `req:comp:g-10-list` | List | §6.4 Table | 독립 재료 | direct | verified | component:list | component:list: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 961ce3d0c0b4950a |
| `req:comp:g-11-list-item` | List Item | §6.4 Table | 복합 패턴 | part-of | verified | component:list | component:list: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 961ce3d0c0b4950a |
| `req:comp:g-12-tree-view` | Tree View | §6.4 Table | 독립 재료 | direct | verified | purpose:table.tree | purpose:table.tree: src/platform/families/data-display.mjs#renderTree; probe OK: assembleComponents; hash 34f9b068e28f1e26 |
| `req:comp:g-13-kanban` | Kanban | §6.4 Table | 독립 재료 | direct | verified | component:kanban | component:kanban: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 4e43d91abed9b5e8 |
| `req:comp:g-14-timeline` | Timeline | §6.4 Table | 독립 재료 | direct | verified | component:timeline | component:timeline: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash d30fa692f1a9e139 |
| `req:comp:g-15-activity-feed` | Activity Feed | §6.4 Table | 변형 | variant | verified | component:timeline | component:timeline: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash d30fa692f1a9e139 |
| `req:comp:g-16-master-detail` | Master-detail | §6.4 Table | 복합 패턴 | direct | verified | component:master-detail | component:master-detail: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash b258b6acccf265df |
| `req:comp:g-17-key-value-inspector` | Key-value Inspector | §6.4 Table | 복합 패턴 | direct | verified | purpose:table.inspector | purpose:table.inspector: src/platform/families/data-display.mjs#renderInspector; probe OK: assembleComponents; hash 0946ca9efe012cc8 |
| `req:comp:g-18-log-viewer` | Log Viewer | §6.4 Table | 복합 패턴 | direct | catalog-visible | purpose:table.log-viewer | purpose:table.log-viewer: src/platform/families/data-display.mjs#renderLogViewer; probe OK: assembleComponents; hash a5554193b9ad7723; blockedBy no-studio-choice |
| `req:comp:g-19-code-block` | Code Block | §6.4 Table | 독립 재료 | direct | verified | component:code | component:code: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 8d2e1a6d482cbbae |
| `req:comp:g-20-diff-viewer` | Diff Viewer | §6.4 Table | 독립 재료 | direct | verified | purpose:table.diff | purpose:table.diff: src/platform/families/data-display.mjs#renderDiff; probe OK: assembleComponents; hash 5ecdda9409fd59fd |
| `req:comp:h-01-modal` | Modal | §6.4 Modal / Drawer / Popover | 독립 재료 | direct | verified | base-component:modal-dialog | base-component:modal-dialog: src/materials/modal.mjs#renderModal; probe OK: compileBlueprint(isolated) via component:modal-dialog; hash d3985b9936ed55a6 |
| `req:comp:h-02-alert-dialog` | Alert Dialog | §6.4 Modal / Drawer / Popover | 변형 | variant | verified | base-component:modal-dialog | base-component:modal-dialog: src/materials/modal.mjs#renderModal; probe OK: compileBlueprint(isolated) via component:modal-dialog; hash d3985b9936ed55a6 |
| `req:comp:h-03-confirmation-dialog` | Confirmation Dialog | §6.4 Modal / Drawer / Popover | 독립 재료 | direct | verified | purpose:feedback.confirm | purpose:feedback.confirm: src/platform/families/feedback.mjs#renderFeedbackConfirm; probe OK: assembleComponents; hash d18868aadca3b645 |
| `req:comp:h-04-drawer` | Drawer | §6.4 Modal / Drawer / Popover | 독립 재료 | direct | catalog-visible | purpose:overlay.drawer | purpose:overlay.drawer: src/platform/families/ehi.mjs#renderDrawer; probe OK: assembleComponents; hash b2f33edb9a9d20fc; blockedBy no-studio-choice |
| `req:comp:h-05-bottom-sheet` | Bottom Sheet | §6.4 Modal / Drawer / Popover | 변형 | variant | verified | base-component:modal-dialog | base-component:modal-dialog: src/materials/modal.mjs#renderModal; probe OK: compileBlueprint(isolated) via component:modal-dialog; hash d3985b9936ed55a6 |
| `req:comp:h-06-popover` | Popover | §6.4 Modal / Drawer / Popover | 독립 재료 | direct | catalog-visible | purpose:overlay.popover | purpose:overlay.popover: src/platform/families/ehi.mjs#renderPopover; probe OK: assembleComponents; hash e6ae80fe24abfeea; blockedBy no-studio-choice |
| `req:comp:h-07-tooltip` | Tooltip | §6.4 Modal / Drawer / Popover | 독립 재료 | direct | verified | base-component:tooltip | base-component:tooltip: src/materials/tooltip.mjs#renderTooltip; probe OK: compileBlueprint(isolated) via component:tooltip; hash fbeb998dd4a03f81 |
| `req:comp:h-08-dropdown-menu` | Dropdown Menu | §6.4 Modal / Drawer / Popover | 독립 재료 | direct | catalog-visible | purpose:overlay.dropdown-menu | purpose:overlay.dropdown-menu: src/platform/families/ehi.mjs#renderDropdownMenu; probe OK: assembleComponents; hash 3f012f6584a18640; blockedBy no-studio-choice |
| `req:comp:h-09-contextual-help` | Contextual Help | §6.4 Modal / Drawer / Popover | 독립 재료 | direct | catalog-visible | purpose:overlay.contextual-help | purpose:overlay.contextual-help: src/platform/families/ehi.mjs#renderContextualHelp; probe OK: assembleComponents; hash eecb25b6bd47a390; blockedBy no-studio-choice |
| `req:comp:i-01-alert` | Alert | §6.4 Feedback | 독립 재료 | direct | verified | base-component:feedback-message | base-component:feedback-message: src/materials/feedback.mjs#renderFeedback; probe OK: compileBlueprint(isolated) via component:feedback-message; hash ff2a10ba84641590 |
| `req:comp:i-02-banner` | Banner | §6.4 Feedback | 변형 | variant | verified | base-component:feedback-message | base-component:feedback-message: src/materials/feedback.mjs#renderFeedback; probe OK: compileBlueprint(isolated) via component:feedback-message; hash ff2a10ba84641590 |
| `req:comp:i-03-callout` | Callout | §6.4 Feedback | 독립 재료 | direct | verified | purpose:feedback.callout | purpose:feedback.callout: src/platform/families/ehi.mjs#renderCallout; probe OK: assembleComponents; hash ff6baf9dfb524348 |
| `req:comp:i-04-toast` | Toast | §6.4 Feedback | 변형 | variant | verified | base-component:feedback-message | base-component:feedback-message: src/materials/feedback.mjs#renderFeedback; probe OK: compileBlueprint(isolated) via component:feedback-message; hash ff2a10ba84641590 |
| `req:comp:i-05-snackbar` | Snackbar | §6.4 Feedback | 변형 | variant | verified | base-component:feedback-message | base-component:feedback-message: src/materials/feedback.mjs#renderFeedback; probe OK: compileBlueprint(isolated) via component:feedback-message; hash ff2a10ba84641590 |
| `req:comp:i-06-inline-error` | Inline Error | §6.4 Feedback | 변형 | variant | verified | base-component:input-control | base-component:input-control: src/materials/input.mjs#renderInput; probe OK: compileBlueprint(isolated) via component:input-control; hash 690355962d62b2a8 |
| `req:comp:i-07-empty-state` | Empty State | §6.4 Feedback | 독립 재료 | direct | verified | state-pattern:empty-illustrated, state-pattern:empty-inline, component:empty-state | state-pattern:empty-illustrated: renderer 미지정; probe OK: assembleDesign; hash e6a2fa0d4a865e31<br>state-pattern:empty-inline: renderer 미지정; probe OK: assembleDesign; hash 322943cbb38c8e14<br>component:empty-state: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash d5b10cbbe77870aa |
| `req:comp:i-08-error-state` | Error State | §6.4 Feedback | 독립 재료 | direct | verified | state-pattern:error-panel, state-pattern:error-banner | state-pattern:error-panel: renderer 미지정; probe OK: assembleDesign; hash e55d1ba6a3f982e7<br>state-pattern:error-banner: renderer 미지정; probe OK: assembleDesign; hash 3e575b018d05e493; blockedBy no-observable-output |
| `req:comp:i-09-success-state` | Success State | §6.4 Feedback | 독립 재료 | direct | catalog-visible | state-pattern:success-confirmation, state-pattern:success-toast, purpose:feedback.result | state-pattern:success-confirmation: renderer 미지정; probe OK: assembleDesign; hash a0103b064fb7822b; blockedBy no-observable-output<br>state-pattern:success-toast: renderer 미지정; probe OK: assembleDesign; hash a0103b064fb7822b; blockedBy no-observable-output<br>purpose:feedback.result: src/platform/families/feedback.mjs#renderFeedbackResult; probe OK: assembleComponents; hash fd8b1fbda9aea630; blockedBy no-studio-choice |
| `req:comp:i-10-skeleton` | Skeleton | §6.4 Feedback | 독립 재료 | direct | verified | state-pattern:loading-skeleton, component:skeleton | state-pattern:loading-skeleton: renderer 미지정; probe OK: assembleDesign; hash c8492016fdaffba7<br>component:skeleton: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 2ffc210706879a72 |
| `req:comp:i-11-spinner` | Spinner | §6.4 Feedback | 독립 재료 | direct | verified | state-pattern:loading-spinner | state-pattern:loading-spinner: renderer 미지정; probe OK: assembleDesign; hash 0a10d35e9a4d46c3 |
| `req:comp:i-12-linear-progress` | Linear Progress | §6.4 Feedback | 독립 재료 | direct | verified | purpose:feedback.progress, component:progress | purpose:feedback.progress: src/platform/families/feedback.mjs#renderFeedbackProgress; probe OK: assembleComponents; hash 47894c3b45219ef7<br>component:progress: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash e0200912820f16eb |
| `req:comp:i-13-circular-progress` | Circular Progress | §6.4 Feedback | 독립 재료 | direct | verified | purpose:feedback.circular-progress | purpose:feedback.circular-progress: src/platform/families/ehi.mjs#renderCircularProgress; probe OK: assembleComponents; hash 30f857837a6535ce |
| `req:comp:i-14-step-progress` | Step Progress | §6.4 Feedback | 변형 | variant | verified | purpose:feedback.progress | purpose:feedback.progress: src/platform/families/feedback.mjs#renderFeedbackProgress; probe OK: assembleComponents; hash 47894c3b45219ef7 |
| `req:comp:i-15-loading-overlay` | Loading Overlay | §6.4 Feedback | 독립 재료 | direct | verified | purpose:feedback.loading-overlay | purpose:feedback.loading-overlay: src/platform/families/ehi.mjs#renderLoadingOverlay; probe OK: assembleComponents; hash 6c5fc9c31e917773 |
| `req:comp:i-16-status-indicator` | Status Indicator | §6.4 Feedback | 독립 재료 | direct | verified | purpose:feedback.status-indicator | purpose:feedback.status-indicator: src/platform/families/ehi.mjs#renderStatusIndicator; probe OK: assembleComponents; hash dc36de4d9c33142a |
| `req:comp:j-01-badge` | Badge | §6.4 기타 컴포넌트 | 변형 | variant | verified | component:tags | component:tags: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 863b37f53b9f5789 |
| `req:comp:j-02-status-badge` | Status Badge | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.status-badge | purpose:info.status-badge: src/platform/families/info-media.mjs#renderStatusBadge; probe OK: assembleComponents; hash f506573ad2db970b |
| `req:comp:j-03-chip` | Chip | §6.4 기타 컴포넌트 | 변형 | variant | verified | component:tags | component:tags: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 863b37f53b9f5789 |
| `req:comp:j-04-filter-chip` | Filter Chip | §6.4 기타 컴포넌트 | 변형 | variant | catalog-visible | purpose:form.filter | purpose:form.filter: src/platform/families/form.mjs#renderFormFilter; probe OK: assembleComponents; hash 063424ba49b95392; blockedBy no-studio-choice |
| `req:comp:j-05-tag` | Tag | §6.4 기타 컴포넌트 | 변형 | variant | verified | component:tags | component:tags: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 863b37f53b9f5789 |
| `req:comp:j-06-avatar` | Avatar | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.avatar | purpose:info.avatar: src/platform/families/info-media.mjs#renderAvatar; probe OK: assembleComponents; hash 529e8386abeccc28 |
| `req:comp:j-07-avatar-group` | Avatar Group | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.avatar-group | purpose:info.avatar-group: src/platform/families/info-media.mjs#renderAvatarGroup; probe OK: assembleComponents; hash 65d0f61c9ff8f8cc |
| `req:comp:j-08-accordion` | Accordion | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.accordion | purpose:info.accordion: src/platform/families/info-media.mjs#renderAccordion; probe OK: assembleComponents; hash 6042e95900173a4c |
| `req:comp:j-09-collapsible` | Collapsible | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:info.collapsible | purpose:info.collapsible: src/platform/families/info-media.mjs#renderCollapsible; probe OK: assembleComponents; hash cf5677c454215aba; blockedBy no-studio-choice |
| `req:comp:j-10-divider` | Divider | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:divider | component:divider: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 2aa9fb90201f431a |
| `req:comp:j-11-counter` | Counter | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.counter | purpose:info.counter: src/platform/families/info-media.mjs#renderCounter; probe OK: assembleComponents; hash b4cd4b1e05fde1b1 |
| `req:comp:j-12-notification-indicator` | Notification Indicator | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.notification-indicator | purpose:info.notification-indicator: src/platform/families/info-media.mjs#renderNotificationIndicator; probe OK: assembleComponents; hash 3f0a0efef837ce19 |
| `req:comp:j-13-keyboard-shortcut` | Keyboard Shortcut | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.keyboard-shortcut | purpose:info.keyboard-shortcut: src/platform/families/info-media.mjs#renderKeyboardShortcut; probe OK: assembleComponents; hash 1beeb85662e6c947 |
| `req:comp:j-14-metadata-row` | Metadata Row | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.metadata-row | purpose:info.metadata-row: src/platform/families/info-media.mjs#renderMetadataRow; probe OK: assembleComponents; hash d30bc05f7f98dfba |
| `req:comp:j-15-stat-comparison` | Stat Comparison | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:info.stat-comparison | purpose:info.stat-comparison: src/platform/families/info-media.mjs#renderStatComparison; probe OK: assembleComponents; hash a84c7739dc735099 |
| `req:comp:k-01-image` | Image | §6.4 기타 컴포넌트 | 변형 | variant | verified | component:media | component:media: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash cec440457270c348 |
| `req:comp:k-02-responsive-image` | Responsive Image | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:media.responsive-image | purpose:media.responsive-image: src/platform/families/info-media.mjs#renderResponsiveImage; probe OK: assembleComponents; hash 1ef2a217e162fdea |
| `req:comp:k-03-media-frame` | Media Frame | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | media:bold-poster, media:duotone-round, media:fine-editorial, media:line-soft-frame, media:solid-cover, media:square-tech | media:bold-poster: renderer 미지정; probe OK: assembleDesign; hash 517c8ae2975971a2<br>media:duotone-round: renderer 미지정; probe OK: assembleDesign; hash 6e741f9bf95d0de6<br>media:fine-editorial: renderer 미지정; probe OK: assembleDesign; hash 5ad2cb9bf66808d6<br>media:line-soft-frame: renderer 미지정; probe OK: assembleDesign; hash 3e575b018d05e493<br>media:solid-cover: renderer 미지정; probe OK: assembleDesign; hash d16eaf35efc6fc71<br>media:square-tech: renderer 미지정; probe OK: assembleDesign; hash adfcf13c1e19e7ca |
| `req:comp:k-04-gallery` | Gallery | §6.4 기타 컴포넌트 | 복합 패턴 | direct | verified | component:gallery | component:gallery: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 99fa1ddc6d831fae |
| `req:comp:k-05-carousel` | Carousel | §6.4 기타 컴포넌트 | 복합 패턴 | direct | verified | purpose:media.carousel | purpose:media.carousel: src/platform/families/info-media.mjs#renderCarousel; probe OK: assembleComponents; hash 0a2905b449ff0288 |
| `req:comp:k-06-video-frame` | Video Frame | §6.4 기타 컴포넌트 | 변형 | variant | verified | component:media | component:media: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash cec440457270c348 |
| `req:comp:k-07-audio-player-ui` | Audio Player UI | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:media.audio-player | purpose:media.audio-player: src/platform/families/info-media.mjs#renderAudioPlayer; probe OK: assembleComponents; hash 39bc04d61ea35e7f |
| `req:comp:k-08-file-preview` | File Preview | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:media.file-preview | purpose:media.file-preview: src/platform/families/info-media.mjs#renderFilePreview; probe OK: assembleComponents; hash b7fe066cdd3621a9 |
| `req:comp:k-09-image-comparison` | Image Comparison | §6.4 기타 컴포넌트 | 복합 패턴 | direct | verified | purpose:media.image-comparison | purpose:media.image-comparison: src/platform/families/info-media.mjs#renderImageComparison; probe OK: assembleComponents; hash 9e47adf30af2279f |
| `req:comp:k-10-figure-and-caption` | Figure and Caption | §6.4 기타 컴포넌트 | 복합 패턴 | direct | verified | purpose:media.figure-caption | purpose:media.figure-caption: src/platform/families/info-media.mjs#renderFigureCaption; probe OK: assembleComponents; hash a17c87b4e6957a8d |
| `req:comp:k-11-quote` | Quote | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:quote | component:quote: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash b5e19bd7c5f453d8 |
| `req:comp:k-12-rich-text-content` | Rich Text Content | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:prose | component:prose: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 9c5af0b85588a57f |
| `req:comp:l-01-stack` | Stack | §6.4 Composition | 독립 재료 | direct | catalog-visible | component:stack | component:stack: src/platform/families/layout.mjs#renderLayoutComponent; probe OK: assembleComponents(layouts); hash 359d8271a859a9af; blockedBy no-studio-choice |
| `req:comp:l-02-cluster` | Cluster | §6.4 Composition | 독립 재료 | direct | catalog-visible | layout-primitive:cluster | layout-primitive:cluster: src/layout.mjs#layoutContractCSS; probe OK: selectors in compileBlueprint(templates of 2 patterns); hash fd3c2b850ad91721; blockedBy no-studio-choice |
| `req:comp:l-03-grid` | Grid | §6.4 Composition | 독립 재료 | direct | verified | component:grid | component:grid: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash dd0466644b142205 |
| `req:comp:l-04-responsive-grid` | Responsive Grid | §6.4 Composition | 독립 재료 | direct | catalog-visible | layout:equal-grid, layout-primitive:flow | layout:equal-grid: renderer 미지정; probe OK: assembleLayout(specimen); hash 466610f0f3b5d1c6; blockedBy no-studio-choice<br>layout-primitive:flow: src/layout.mjs#flowCSS; probe OK: selectors in compileBlueprint(templates of 3 patterns); hash f7a2532d3ce1f647; blockedBy no-studio-choice |
| `req:comp:l-05-split` | Split | §6.4 Composition | 독립 재료 | direct | verified | layout-primitive:split, component:split | layout-primitive:split: src/layout.mjs#layoutContractCSS; probe OK: selectors in compileBlueprint(templates of 5 patterns); hash 4687022a0a85269f; blockedBy no-studio-choice<br>component:split: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash e11cefa6fed87c17 |
| `req:comp:l-06-bento` | Bento | §6.4 Composition | 복합 패턴 | direct | verified | layout-primitive:bento, component:bento | layout-primitive:bento: src/layout.mjs#bentoPlan; probe OK: selectors in compileBlueprint(templates of 1 patterns); hash b1045bd3113a333b; blockedBy no-studio-choice<br>component:bento: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 40f152566268c153 |
| `req:comp:l-07-container` | Container | §6.4 Composition | 독립 재료 | direct | catalog-visible | component:container | component:container: src/platform/families/layout.mjs#renderLayoutComponent; probe OK: assembleComponents(layouts); hash f60e7e1421a7e8d1; blockedBy no-studio-choice |
| `req:comp:l-08-section` | Section | §6.4 Composition | 독립 재료 | direct | verified | component:section | component:section: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 168515aca9262bf4 |
| `req:comp:l-09-center` | Center | §6.4 Composition | 독립 재료 | direct | catalog-visible | layout:centered-hero | layout:centered-hero: renderer 미지정; probe OK: assembleLayout(specimen); hash 419037b154651bc2; blockedBy no-studio-choice |
| `req:comp:l-10-sidebar-layout` | Sidebar Layout | §6.4 Composition | 복합 패턴 | direct | verified | component:aside | component:aside: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 8ba602c5a86878ea |
| `req:comp:l-11-master-detail-layout` | Master-detail Layout | §6.4 Composition | 복합 패턴 | direct | verified | component:master-detail | component:master-detail: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash b258b6acccf265df |
| `req:comp:l-12-sticky-region` | Sticky Region | §6.4 Composition | 복합 패턴 | direct | catalog-visible | layout:sticky-action-layout | layout:sticky-action-layout: renderer 미지정; probe OK: assembleLayout(specimen); hash 027ae7a49ba94620; blockedBy no-studio-choice |
| `req:comp:l-13-scroll-area` | Scroll Area | §6.4 Composition | 복합 패턴 | direct | catalog-visible | layout:master-detail | layout:master-detail: renderer 미지정; probe OK: assembleLayout(specimen); hash 31e324bcd0444e07; blockedBy no-studio-choice |
| `req:comp:l-14-resizable-panel` | Resizable Panel | §6.4 Composition | 복합 패턴 | direct | catalog-visible | component:resizable-panel | component:resizable-panel: src/platform/families/layout.mjs#renderLayoutComponent; probe OK: assembleComponents(layouts); hash a9c1f72fcacd938d; blockedBy no-studio-choice |
| `req:comp:m-01-filter-toolbar` | Filter Toolbar | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.filter-toolbar | purpose:work.filter-toolbar: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 3cab444097a02e92; blockedBy no-studio-choice |
| `req:comp:m-02-search-toolbar` | Search Toolbar | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.search-toolbar | purpose:work.search-toolbar: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 7999f9e0208a170f; blockedBy no-studio-choice |
| `req:comp:m-03-bulk-action-toolbar` | Bulk Action Toolbar | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.bulk-action-toolbar | purpose:work.bulk-action-toolbar: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash b089416162c9793d; blockedBy no-studio-choice |
| `req:comp:m-04-data-summary` | Data Summary | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.data-summary | purpose:work.data-summary: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash d294a138afb85cfd |
| `req:comp:m-05-dashboard-kpi-grid` | Dashboard KPI Grid | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.dashboard-kpi-grid | purpose:work.dashboard-kpi-grid: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 3792d450740a4cf9 |
| `req:comp:m-06-approval-panel` | Approval Panel | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.approval-panel | purpose:work.approval-panel: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 87819d8121866e38 |
| `req:comp:m-07-audit-log` | Audit Log | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.audit-log | purpose:work.audit-log: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 9880314bbafbe9ca; blockedBy no-studio-choice |
| `req:comp:m-08-permission-matrix` | Permission Matrix | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.permission-matrix | purpose:work.permission-matrix: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 2fe40d2c4aa86e00 |
| `req:comp:m-09-status-management` | Status Management | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.status-management | purpose:work.status-management: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash a897d6efb6edcb4d; blockedBy no-studio-choice |
| `req:comp:m-10-settings-form` | Settings Form | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.settings-form | purpose:work.settings-form: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 5d5a588aed0c9cd3; blockedBy no-studio-choice |
| `req:comp:m-11-search-result-list` | Search Result List | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.search-result-list | purpose:work.search-result-list: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash ec3a577cdaf1ed3c; blockedBy no-studio-choice |
| `req:comp:m-12-user-management-table` | User Management Table | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.user-management-table | purpose:work.user-management-table: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 2fa11354a50fa5a7 |
| `req:comp:m-13-task-list` | Task List | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.task-list | purpose:work.task-list: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash dafa4faf1ccff444 |
| `req:comp:m-14-workflow-steps` | Workflow Steps | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.workflow-steps | purpose:work.workflow-steps: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 083226f659011090 |
| `req:comp:m-15-comment-thread` | Comment Thread | §6.4 Composition | 복합 패턴 | direct | verified | purpose:work.comment-thread | purpose:work.comment-thread: src/platform/families/work-patterns.mjs#renderWorkPattern; probe OK: assembleComponents; hash 1c527ac6038be92e |
| `req:comp:n-01-product-grid` | Product Grid | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:grid | component:grid: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash dd0466644b142205 |
| `req:comp:n-02-product-detail-summary` | Product Detail Summary | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:buy-box | component:buy-box: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 8aeb17de8bd3961d |
| `req:comp:n-03-product-variant-selector` | Product Variant Selector | §6.4 기타 컴포넌트 | 복합 패턴 | part-of | verified | component:buy-box | component:buy-box: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 8aeb17de8bd3961d |
| `req:comp:n-04-quantity-selector` | Quantity Selector | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | base-component:input-control | base-component:input-control: src/materials/input.mjs#renderInput; probe OK: compileBlueprint(isolated) via component:input-control; hash 690355962d62b2a8 |
| `req:comp:n-05-price-display` | Price Display | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:buy-box | component:buy-box: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 8aeb17de8bd3961d |
| `req:comp:n-06-discount-display` | Discount Display | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | purpose:card.product | purpose:card.product: src/platform/families/card.mjs#renderCardProduct; probe OK: assembleComponents; hash 423c05d766446480 |
| `req:comp:n-07-cart-item` | Cart Item | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:summary | component:summary: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 4c3b9e6eddc50edb |
| `req:comp:n-08-cart-summary` | Cart Summary | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:summary | component:summary: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 4c3b9e6eddc50edb |
| `req:comp:n-09-checkout-summary` | Checkout Summary | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:summary | component:summary: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash 4c3b9e6eddc50edb |
| `req:comp:n-10-order-status` | Order Status | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:steps | component:steps: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash e59f1e4c2dd37e80 |
| `req:comp:n-11-review-summary` | Review Summary | §6.4 기타 컴포넌트 | 독립 재료 | direct | verified | component:reviews | component:reviews: src/render/nodes.mjs#makeRenderer; probe OK: compileBlueprint(isolated); hash f0844e0d976413e0 |
| `req:comp:o-01-mobile-header` | Mobile Header | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:navigation.topbar | purpose:navigation.topbar: src/platform/families/navigation.mjs#renderNavigationTopbar; probe OK: assembleComponents; hash a8919d12082e3c6c; blockedBy no-studio-choice |
| `req:comp:o-02-bottom-navigation` | Bottom Navigation | §6.4 기타 컴포넌트 | 독립 재료 | direct | catalog-visible | purpose:navigation.bottom | purpose:navigation.bottom: src/platform/families/navigation.mjs#renderNavigationBottom; probe OK: assembleComponents; hash 3ab2c19b4ed8df2e; blockedBy no-studio-choice |
| `req:comp:o-03-action-sheet` | Action Sheet | §6.4 기타 컴포넌트 | 복합 패턴 | direct | catalog-visible | purpose:mobile.action-sheet | purpose:mobile.action-sheet: src/platform/families/mobile.mjs#renderMobileActionSheet; probe OK: assembleComponents; hash e9f3515ae29050cc; blockedBy no-studio-choice |
| `req:comp:o-04-mobile-list-cell` | Mobile List Cell | §6.4 기타 컴포넌트 | 복합 패턴 | direct | catalog-visible | purpose:mobile.list-cell | purpose:mobile.list-cell: src/platform/families/mobile.mjs#renderMobileListCell; probe OK: assembleComponents; hash 6c6835f150302e4c; blockedBy no-studio-choice |
| `req:comp:o-05-mobile-search` | Mobile Search | §6.4 기타 컴포넌트 | 변형 | variant | catalog-visible | purpose:form.search | purpose:form.search: src/platform/families/form.mjs#renderFormSearch; probe OK: assembleComponents; hash dc222f21134e23c9; blockedBy no-studio-choice |
| `req:comp:o-06-mobile-tab-bar` | Mobile Tab Bar | §6.4 기타 컴포넌트 | 변형 | variant | catalog-visible | purpose:navigation.bottom | purpose:navigation.bottom: src/platform/families/navigation.mjs#renderNavigationBottom; probe OK: assembleComponents; hash 3ab2c19b4ed8df2e; blockedBy no-studio-choice |
| `req:comp:o-07-full-screen-dialog` | Full-screen Dialog | §6.4 기타 컴포넌트 | 복합 패턴 | direct | catalog-visible | purpose:mobile.full-screen-dialog | purpose:mobile.full-screen-dialog: src/platform/families/mobile.mjs#renderMobileFullScreenDialog; probe OK: assembleComponents; hash 499436ef49b4e87a; blockedBy no-studio-choice |
| `req:comp:o-08-mobile-filter-panel` | Mobile Filter Panel | §6.4 기타 컴포넌트 | 복합 패턴 | direct | catalog-visible | purpose:mobile.filter-panel | purpose:mobile.filter-panel: src/platform/families/mobile.mjs#renderMobileFilterPanel; probe OK: assembleComponents; hash 489b594d7ca06344; blockedBy no-studio-choice |
| `req:comp:o-09-sticky-bottom-action` | Sticky Bottom Action | §6.4 기타 컴포넌트 | 복합 패턴 | direct | catalog-visible | purpose:mobile.sticky-action | purpose:mobile.sticky-action: src/platform/families/mobile.mjs#renderMobileStickyAction; probe OK: assembleComponents; hash eec918f9036f9d76; blockedBy no-studio-choice |
| `req:comp:o-10-safe-area-container` | Safe-area Container | §6.4 기타 컴포넌트 | 복합 패턴 | direct | catalog-visible | purpose:mobile.safe-area | purpose:mobile.safe-area: src/platform/families/mobile.mjs#renderMobileSafeArea; probe OK: assembleComponents; hash ba57d0c28271c4bd; blockedBy no-studio-choice |
<!-- inventory-table:end -->

## 카탈로그 노출 및 목적지 지표 체계

카탈로그와 매니페스트(`MATERIAL-COVERAGE.json`), 공개 청크 및 검색 색인 간의 노출 수치는 다음 계약에 따라 상호 연결된다.

1. **검색 `/components` 링크 (270개)**: `site/search-index.json` 및 `site/catalog-chunks/*.json`에 수록된 756개 재료 항목 중 상세 URL 접두사가 `/components`인 고유 재료 ID 집합. 부품 64종(`component`), 목적 패밀리 125종(`purpose-family`), 레이아웃 24종(`layout`), 차트 프리셋 44종(`chart-preset`), 레이아웃 컴포넌트 7종(`layout-component`), 레이아웃 원시 6종(`layout-primitive`)으로 구성된다.
2. **직접 상세 근거 (65개)**: `apps/web/app/components/[componentId]/page.tsx`의 정적 경로 생성기(`generateStaticParams`)와 카탈로그 레지스트리 2.6.0 (`catalogRows('components')`)을 통해 독자적인 상세 페이지가 직접 입증된 65개 컴포넌트(`component2_6`).
3. **`catalogVia` 기반 별칭 (10개)**: 플랫폼 기반 컴포넌트(`base-component:*`) 10종(`button-control`, `card-surface`, `data-table`, `feedback-message`, `input-control`, `modal-dialog`, `navigation-menu`, `select-control`, `tabs-control`, `tooltip`)은 대응하는 `component:*`의 카탈로그 표면(`web:/components`, `web:/components/[componentId]`)을 상속하여 별칭으로 연결된다.
4. **`/components` 노출 레코드 (280개)**: 매니페스트 `MATERIAL-COVERAGE.json`에서 `catalogSurfaces`에 `web:/components`를 포함하는 총 재료 레코드 수. 검색/청크의 직접 노출 270개에 `catalogVia` 기반 별칭 10개를 합산한 값이다.
5. **고유 목적지 (523개)**: 32개 청크(총 756개 재료 항목) 및 검색 색인이 가리키는 고유 HTTP URL 목적지 총수 (`/components/*` 270개 + `/materials/*` 253개). 모든 목적지는 3xx 리디렉션 없이 최초 응답 200 및 요청 경로와 일치하는 목적지로 응답해야 한다.
