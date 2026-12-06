# 페이지 단위 조립 파이프라인(W5-a)

계약 0.5.0. 코드: `src/platform/page.mjs`(단계와 후보), `src/platform/page-content.mjs`(목적·콘텐츠 → 계획), `src/platform/axes.mjs`(기존 규칙 → 관계). 기준은 [ADR 0012](../adr/0012-assembly-platform.md) §5, §6, §9다.

AI가 HTML이나 CSS를 만들지 않는다. 출력의 모든 마크업은 등록된 재료의 구현(구형 노드 렌더러, 기반 컴포넌트 렌더러)에서 나오고, CSS는 구형 스타일시트와 플랫폼 토큰 블록으로 이루어진다. 요청에는 HTML·CSS를 넣을 키가 없다(`P_REQUEST_KEY`).

## 1. 단계

`assemblePage(request, env)`는 요청 하나에 복수 후보를 낸다. `env = createPlatform()`의 결과다.

| 단계 | 하는 일 | 진단 |
|---|---|---|
| 1 `normalizePage` | 목적·콘텐츠 요청 모양 검사(닫힌 키) | `P_REQUEST*`, `P_PAGE_PURPOSE`, `P_ATTR_*` |
| 2 `planPage` | 패턴·슬롯·페이지 축 결정, 콘텐츠·컴포넌트를 슬롯에 배치 | `P_PAGE_CONTENT`·`P_PAGE_OVERFLOW`·`P_PAGE_SLOT`·`P_PAGE_COMPONENT`·`P_PAGE_CHART`·`P_PAGE_PATTERN`, `P_REL_FORBIDS` |
| 3 `exploreCandidates` | 팔레트·세트·타이포·패밀리 조합 탐색 | `P_SELECT_EMPTY`, `P_ATTR_*` |
| 4 `evaluateCandidates` | 관계·계산 관계 평가(축 금지 포함) | `P_REL_*`, `P_CHECK_*` |
| 5 `assembleCandidates` | 코드 조립(노드 트리 → 렌더 → CSS) | `P_RENDER`, `P_ATTR_LOCKED`·`P_ATTR_AXIS`·`P_ATTR_VALUE` |
| 6 `verifyCandidates` | 품질 검사(대비, 변수 누락, 서체 한도, 페이지 검증기) | `P_CHECK_CONTRAST`, `P_TOKEN_MISSING`, `P_PAGE_INVALID` |
| 7 `compareCandidates` | 순위, 추천 이유, 후보 간 차이 | |

단계가 error로 끝나면 `ok: false`, `stage`는 마지막으로 돈 단계다. 후보가 없으면 `blocked`에 막힌 재료와 조합이 코드·이유와 함께 남는다.

## 2. 요청

```js
assemblePage({
  purpose: 'work-dashboard',            // saas-landing | work-dashboard | editorial-docs | commerce (필수)
  pattern?: 'dashboard-grid',           // 목적이 허용하는 패턴. 없으면 콘텐츠 양이 고른다
  shell?, width?, density?, mode?,      // 요청한 축은 바꾸지 않는다. mode는 light|dark
  styleContext?, palette?, subtokenSet?, typeSystem?, families?: [id],
  components?: [{base, family?, props?, content, slot?}],   // 기반 컴포넌트를 슬롯에 놓는다
  content?: {name, nav, title, description, actions, kpis, charts, table, list,
             hero, features, featuresTitle, quotes, faq, cta, lead, sections, notice, products, productsTitle},
  candidates?: 1..8,                    // 기본 3
}, env)
```

요구한 재료(`palette` 등)는 검사해 그대로 쓰고 `decisions[].source: 'intent'`로 남긴다. 요구하지 않은 재료는 추천 순위에서 고른다.

- `purpose: 'work-dashboard', domainContext: 'mobile-app', context: 'listing'`은 `mobile-navigation`으로 `content.list`를 배치한다. `context: 'auth'`에서는 `mobile-form`으로 `content.form: {title, fields, submitLabel, intro?, variant?}`를 배치한다. 필드는 카탈로그의 기존 form 노드 필드 계약을 따른다.
- `purpose: 'editorial-docs', domainContext: 'social', context: 'article'`은 `editorial-article`에서 `content.list` 게시물을 입력 순서대로 배치한다. 함께 읽을 본문은 `content.sections`, `content.lead`, `content.description` 중 하나로 제공한다.

## 3. 데이터 양이 배치를 바꾼다

| 입력 | 규칙 | 근거 기록 |
|---|---|---|
| KPI 개수 | 열 수는 마지막 줄에 한 칸만 남지 않고 빈 칸이 가장 적은 값: 2 이하 2열, 3 → 3열, 4 → 4열, 5·6 → 3열, 7·8 → 4열, 9 → 3열, 10 이상 → 4열. 7개 이상이면 밀도를 compact로(요청하지 않았을 때). 12개 초과는 거부(`P_PAGE_OVERFLOW`), 2개 미만도 거부 | `layout.kpis.columns` |
| 표 행 수 | 10행 이하 plain. 11행 이상 striped와 검색·필터 줄. 20행 초과는 20행씩 쪽으로 나눠 1쪽을 놓고 페이지네이션을 둔다. 쪽 이동 칸이 있는 `erp-workspace`만 가능하고, 차트와 함께면 두 패턴이 모두 맞지 않아 이유를 낸다 | `layout.table.*` |
| 차트 개수 | 1개는 그대로, 2~6개는 격자(2·4개 2열, 3·5·6개 3열). 목록이 함께면 본문+보조 영역. 6개 초과는 거부 | `layout.charts.columns` |
| 기능 카드 수(랜딩) | KPI와 같은 열 규칙. 12개를 넘으면 구역을 나눈다. 패밀리가 있으면 구형 card 대신 `card-surface` 패밀리 구성원으로 놓는다 | `layout.features[n].columns` |
| 섹션 수(문서) | 4개 이하 `editorial-article`, 5개 이상 `docs-reference` | `layout.pattern` |
| 상품 수(커머스) | 열 수 규칙, 한 쪽 12개씩 나눠 1쪽과 페이지네이션 | `layout.products.pages` |

표를 쪽으로 나누면 1쪽 밖의 행은 이 화면에 없다. 그 사실이 `decisions`에 "1쪽(20행)이고 쪽 이동은 페이지네이션이 맡는다"로 남는다. 구형 `table`과 `data-table` 노드가 모두 40행 상한이라 한 노드에 담을 방법이 없다.

## 4. 컴포넌트와 차트가 실제로 들어가는 방식

- `components[].base`의 id 끝(`card-surface`)이 2.6.0 노드 이름이다. 슬롯이 그 노드(또는 그 노드가 `placeLike`로 따르는 부품)를 직접 받거나, 격자를 받으면 격자 칸으로 넣는다. 격자는 2칸 이상이라 컴포넌트 하나만으로는 새 격자를 만들 수 없다(이미 격자가 있는 슬롯을 `slot`으로 고르면 합친다).
- `components[].purpose`와 `slot`을 명시하면 본문 섹션을 받는 슬롯에 목적 컴포넌트를 넣을 수 있다. 본문 사용을 선언한 버튼 묶음도 해당하며, 플로팅 액션 버튼과 헤더·오버레이 전용 배치는 이 경로로 자동 변환하지 않는다. 기존 섹션에 합치거나 용량 내 새 섹션을 사용한다. 슬롯을 생략한 기존 자동 배치는 바뀌지 않는다.
- `dashboard-grid`의 `insights`, `erp-workspace`의 `work`를 명시하면 폼·업무 패턴·본문용 버튼을 기존 데이터 콘텐츠와 함께 등록된 `aside` 및 `section`으로 조립할 수 있다. 기존 표·차트·목록을 삭제하지 않으며, 기존 콘텐츠가 비어 있으면 해당 패턴의 뼈대를 사용한다. 페이지 맥락·컴포넌트 계약 및 슬롯 용량은 그대로 적용한다.
- 넣지 못하면 다른 곳에 놓지 않고 이유와 대안 슬롯을 낸다: 없는 슬롯, 받지 않는 슬롯, 놓을 수 없는 컴포넌트, 격자 1칸.
- 노드는 패밀리의 고정 축(`preset`)과 열린 축(`props`)을 합쳐 만든다. 고정 축을 바꾸려는 `props`는 `P_ATTR_LOCKED`, 계약이 금지한 조합은 `P_REL_CONTRACT`다. 렌더된 카드에는 `data-family`가 붙고 패밀리 모양 변수는 그 범위에만 있다.
- 차트: 등록된 44개 프리셋을 `content.charts[].preset`으로 요청한다. 기존 29개와 확장 15개는 Blueprint 2.7.0에서 실제 차트 노드로 조립된다(확장 형태는 2.6.0 이하에서 열지 않는다). `title`, `caption`, `unit`, `categories`, `series`, `xLabel`, `yLabel`, `axis`, `dataType`, `grid`, `labels`, `legend`, `density`, `responsive`, `bins`를 전달하며, 형태별 데이터 제약은 기존 렌더러의 계약을 적용한다. 일부 시각 옵션의 지원 여부는 형태별 렌더러에 따른다. 프리셋과 상충하는 `kind`, 미등록 키 및 잘못된 자료형은 명시적으로 거부한다. 프리셋 없이도 `kind`·`title`·`series`와 필요한 범주를 전달할 수 있다. 실제 성공 수는 `node scripts/audit-page-chart-presets.mjs`로 측정한다(기본 CI에 전체 스캔을 넣지 않는다).

## 5. 후보

- 탐색: 종류별로 추천 순위의 앞쪽(`BEAM`: 팔레트 4, 세트 3, 타이포 3, 패밀리 2)을 곱한다. 한 재료만으로 알 수 있는 막힘(어느 세트와도 대비를 못 맞추는 팔레트, 한글 한도를 넘는 서체 조합)은 빔을 자르기 전에 걸러 `blocked`에 남긴다.
- 평가: 조합마다 관계 그래프에 선택한 재료와 축 값 재료(페이지 축, 패밀리 모양, 서체 짝)를 함께 넣는다. 금지·계산 관계에 걸리면 `blocked`에 `{combination, blocked: [{code, reason, with}]}`로 남는다.
- 점수: 적용된 `prefers`·`avoids` 우선순위 합 + 스타일 맥락의 축 선호 + 타이포 적합성. 순위는 점수 순이되 이미 고른 후보와 같은 재료(팔레트·세트·타이포·패밀리 묶음)를 공유할 때마다 8점씩 깎아 서로 다른 후보가 앞에 오게 한다. 1순위는 항상 최고 점수다. 같으면 앞선 쪽(결정적).
- 후보 하나: `{id, rank, score, adjustedScore, selection, decisions: [{slot, id, source, score, reasons}], relations: {ok, applied, checks}, quality: {ok, contrast, tokens, type, page}, value: {css, html, script, standalone, tokens, manifest}, reasons, fingerprint}`. `value`는 1순위 후보가 `result.value`다.
- 비교: `comparison.against[]`가 1순위와의 차이(바뀐 재료 종류, 점수 차이, 1순위만 가진 근거 3개, 순위 계산에서 깎인 점수)를 문장으로 낸다.
- 결정적이다. 시간·난수·전역 상태가 없고, 정렬은 점수 내림차순 뒤 id 순이다.

## 6. 기존 규칙을 관계로 옮긴 결과

| 기존 규칙 | 옮긴 곳 | 확인 |
|---|---|---|
| 축 조합 금지 X01~X11(`axisBans`) | `axis-value` 재료 사이의 `forbids` 관계 18쌍(이유는 기존 `why`, 규칙 id를 앞에 붙임) | `tests/platform-pipeline-forbids.test.mjs`: 모든 값 쌍에서 술어와 관계가 일치 |
| 테마 금지(`themes[id].forbid`) | 그 테마에서 온 스타일 맥락이 축 값 재료로 선언하는 `forbids`. 테마 원본을 읽으므로 mode·ornament·backdrop 금지도 빠지지 않는다 | 54개 테마 전부 |
| 패밀리 모양 금지 | 패밀리의 `shape`가 축 값 재료 id가 되어 같은 관계에 걸린다(`recommend`는 순위에서 빼고 `blocked`에 이유) | X04·X05 시험 |

개별 값이 모두 유효해도 조합이 금지면 `P_REL_FORBIDS`와 규칙의 설명이 나온다. 요구하지 않은 축은 규칙이 허용하는 대안으로 옮기고(예: 요청한 `density: compact`와 테마 기본 `icon: line-fine`이 X09로 충돌하면 `icon`을 `line`으로) 그 이동이 `decisions`에 이유와 함께 남는다. 요구한 값끼리의 충돌은 바꾸지 않고 거부한다.

## 7. 기준선의 플랫폼 구간

`node scripts/platform/baseline.mjs`는 `platform` 구간을 낸다(`scripts/platform/platform-baseline.mjs`).

- **실제 조립 가능 조합**: (패턴 × 셸 × 폭 × 밀도 × 모드) × (팔레트 × 세트 × 타이포 × 패밀리) 중 관계·색·서체 평가를 통과한 수. 렌더 없이 계산한다.
- **검증된 조합**: 실제로 `assemblePage`로 조립해 품질 검사를 통과한 요청 수와 서로 다른 출력 수.
- **고유 색 토큰 집합 수**(light·dark), **고유 서체 짝 수**, **고유 패밀리 수**.

다른 작업자의 재료가 main에 들어오면 다시 측정해 `docs/evidence/platform/baseline.json`을 갱신한다.

## 8. 서비스 함수(W5-b에서 공개, 계약 0.6.0)

```js
// src/service/assemble-design.mjs
assembleDesign(request, opts?)   // request는 assemblePage의 요청과 같다. opts.include: html·css·tokens·manifest·blueprint(기본), script·standalone(선택)
// → {ok, value | errors, warnings, catalogVersion, contractVersion}
//   value: {selected, candidates: [...], blocked: [...], comparison, plan, decisions}
//   candidates[].value: {html, css, tokens, manifest, blueprint, sizes}  (+ script·standalone은 include로)
//   candidates[].value.blueprint는 Blueprint 2.7.0(materials). compileBlueprint로 다시 컴파일하면 같은 html·css·tokens가 나온다.
// src/service/platform-materials.mjs
listPlatformMaterials({kind?, context?, tag?, query?, fields?, limit?, cursor?})
getPlatformMaterial({id})                       // 재료 기록과 관계
recommendMaterials({kind, context?, mode?, density?, styleContext?, selected?, fit?})
checkCompatibility({ids, context?, mode?, density?})
// src/service/edit.mjs
listEditOps()   applyEdit({blueprint, steps: [{op, args?}]})
```

REST(`POST /api/v1/assemble` 외)와 MCP(`assemble_design` 외)는 같은 함수를 부르고 같은 요청에 같은 바이트를 낸다(`tests/platform-service-channels.test.mjs`). 목록은 ADR 0012 §9.6.

## 9. 알려진 한계

- 구형 노드 렌더러가 만드는 마크업이라 `data-family` 범위는 `card-surface`에만 붙는다. 다른 기반 컴포넌트(Button, Tabs 등)를 슬롯에 놓는 경로는 같은 규칙(`placeLike`)으로 열려 있지만, 후보마다의 렌더 확인은 카드만 했다.
- 목적 패밀리(`src/platform/families`, W3)는 슬롯의 `purpose` 키로 읽는다. 목적 슬롯과 상태 슬롯은 구형 노드에 표식(`platform-purpose-N`, `platform-state-N`)을 두고 렌더 뒤에 바꾼다.
- 표를 쪽으로 나누면 1쪽 밖의 행은 출력에 없다(§3).
- 스타일 맥락은 요청했을 때만 쓴다. 없으면 목적별 템플릿의 테마 기본값이 페이지 축을 정하고 스타일 맥락 선호는 순위에 들어가지 않는다.

## 10. 스타일 재료(표면·모션·배경·미디어·상태 패턴)

요청에 `surface`, `motion`, `background`, `media`(재료 id)와 `states: {empty?, loading?, error?, success?: 상태 패턴 id}`를 줄 수 있다. 주지 않으면 고른다.

| 재료 | 선택 기준 | 페이지에 닿는 곳 |
|---|---|---|
| 표면 | 스타일 맥락의 축 선호(radius·elevation), 금지, 페이지 축 | 셸 `data-surface`, `--kit-radius`·`--kit-card-border`·`--kit-shadow`·`--kit-shadow-hover` |
| 모션 | 스타일 맥락의 motion 선호, 페이지 맥락 | 셸 `data-motion`, `--kit-dur`·`--kit-ease` 등과 키프레임, `prefers-reduced-motion` |
| 배경 | backdrop(×2)·ornament 선호와 페이지 축 | 셸 `data-bg`, 바탕과 장식 요소(`.kit-deco`) |
| 미디어 | icon 선호 | 셸 `data-media`, 아이콘 선 굵기·끝·채움, 사진·타일 모양 |
| 상태 패턴 | 상태, 자리의 배치, 페이지 밀도 | 상태 자리의 `<section class="kit-state" data-pattern>` |

상태 화면을 놓는 곳: `content.table`·`content.list`·`content.charts[i]`의 `state`(`ready`·`empty`·`loading`·`error`)와 `stateText: {title?, body?, action?, details?}`, 그리고 `content.status: {state, title?, body?, action?}`. 데이터가 빈 표나 목록은 `empty`로 본다. 차트의 상태 화면은 차트 하나만 있고 목록이 없을 때만, 목록의 상태 화면은 차트가 없을 때만 둘 수 있다(격자·보조 영역 안에는 둘 수 없어 `P_PAGE_CONTENT`로 이유를 낸다).

거부: 없는 id(`P_ATTR_UNKNOWN`), 종류·상태 불일치(`P_ATTR_KIND`), 맥락 불일치(`P_ATTR_CONTEXT`), 스타일 맥락이 금지한 값(`P_REL_STYLE_FORBID`), 축 금지(`P_REL_FORBIDS`, 예: light 모드의 글로우 표면은 X05), 자리에 맞지 않는 배치(`P_PAGE_STATE_LAYOUT`).


### 차트 데이터 정확성 (8차)

- 확장 차트의 계열 형태 오류는 예외 대신 `CHART_SHAPE` 진단으로 반환한다. 복합 차트의 명시적 값 축은 막대 계열에만 적용되며 선 계열은 독립 오른쪽 축을 사용한다. 모든 계열에는 `bar` 또는 `line` 표시가 필요하다.
- 그룹/누적 막대의 0값은 높이 0, 진행률의 채움 너비는 실제 비율, 원형 차트의 0값은 면적 없이 표현한다. 복합 차트의 음수 막대는 0 기준선 아래에 표시한다.
- 회귀 검사는 `tests/platform-chart-assembly.test.mjs`에 추가했다. 전체 44개 실측 수치는 별도 감사 스크립트로 확인해야 한다.

- 버블 차트는 명시된 xMin·xMax·yMin·yMax를 반영하며 범위 밖 좌표는 진단한다. 반지름 하한으로 면적 비율을 과장하지 않는다. 전체 감사는 목표 차트 노드와 같은 figure 안의 실제 SVG를 함께 확인한다.

### 확장 차트 옵션 (10차)

- 그룹 막대·100% 누적 막대·다중 선·계단 선·누적 면적·복합·버블 차트는 `responsive: scroll`을 600px SVG 및 키보드 포커스 가능한 스크롤 영역으로 구현한다. 그 외 확장 형태에서는 스크롤 요청을 `CHART_OPTION`으로 진단한다.
- 복합 차트 `showY: no`는 양쪽 값 눈금을 숨긴다. 단일 계열 계단 선도 명시된 범례 위치를 따른다. 축 없는 형태의 격자 메타데이터를 실제 출력과 맞춘다.

### 확장 차트 값 라벨 (11차)

- 정규화 누적 막대·다중 선·누적 면적·복합 차트에서 `values`, `extremes`, `last` 옵션을 실제 값 라벨로 구현한다. 그룹 막대와 함께 결정론적 라벨 충돌 회피를 사용한다. 배치 가능한 위치가 없으면 겹친 텍스트 대신 상세 데이터 표에 원래 값을 남긴다. 정규화 막대 값은 %를 표시한다.

### 목적 컴포넌트 배치 확장 (12차)

- 기존 직접/격자 배치를 우선 유지하고, 슬롯을 생략했는데 직접 배치가 불가능한 본문용 목적 컴포넌트는 본문 섹션 또는 대시보드/ERP 보조 영역을 후보로 삼는다. 명시 슬롯에서도 동일한 본문 적합성을 검사한다.
- `slot:main` 선언을 요구하고 FAB·오버레이 전용 목적은 본문 대체 경로에서 제외한다. 인라인 피드백, 모바일, 정보, 미디어의 본문 배치를 확대한다. 기존 표·차트·목록을 삭제하지 않는다.
- 슬롯 오류의 대안에는 실제 사용 가능한 섹션/보조 영역을 포함한다. 격자는 12칸 상한을 새 격자에도 적용한다.

### 목적 컴포넌트 실제 조립 감사 (13차)

`npm run audit:purpose-pages -- --plan-only`는 등록된 모든 목적 패밀리의 호환 패턴·자동 슬롯·명시 슬롯을 계획 단계에서 조사한다. `npm run audit:purpose-pages`는 계획이 성공한 경로에서 실제 페이지 조립, 목적 재료/표지 노드/HTML 마커, Blueprint의 HTML·CSS 바이트 재현까지 확인하고 첫 성공 경로에서 멈춘다. `--all-routes`는 모든 계획 성공 경로를 실행하며 비용이 크다. `--strict`는 선택한 범위에서 하나라도 실패하면 종료 코드 1을 반환한다. 그룹이나 정확한 목적 id를 추가해 범위를 좁힐 수 있다. 계획 통과 수와 실제 조립 검증 수는 별도 집계하며 계획 전용 모드에서는 verified가 null이다. 이 감사는 기본 Verify에 추가하지 않는다. 등록 수와 실제 성공 수를 혼용하지 않으며 실행 보고서는 별도 수집한다.

### 단일 목적 컴포넌트의 배치 병목 (14차 일부)

- 슬롯 미지정 단일 목적 컴포넌트가 빈 격자에 걸리면 기존 여유 격자/직접 슬롯을 먼저 찾고, 없으면 허용된 섹션/보조 영역을 탐색한다. 명시 슬롯은 변경하지 않으며 같은 슬롯에 허용된 대체 컨테이너만 사용한다. 일반 기반 컴포넌트의 배치와 다중 컴포넌트의 격자 계약은 유지한다.
- `--all-routes --strict`는 실제 실행 경로 중 실패도 종료 코드에 반영한다. 계획 전용 모드에서는 그룹별 verified도 null이다.

### Studio 모바일 목적 컴포넌트 연결 (15차 일부)

- 컴포넌트 상세의 단일 배치 탐색과 명시 위치에 모바일 목록·주요 동작·필터·인증 폼·도움말 슬롯을 등록한다. 이는 시도 후보이며 Core의 승인 여부와는 다르다.
- 모바일 목적 그룹은 모바일 패턴 후보를 먼저 시도한다. 명시/탐색 양쪽에서 `domainContext: mobile-app`을 Studio URL과 조립 요청에 유지한다. 기존 3개 자동 배치 링크와 기존 위치 id는 유지한다.
- URL 왕복과 선택 위치 보존의 단위 회귀 테스트를 추가한다. 실제 조립 성공 수는 별도 전수 감사로 측정한다.

### Studio 차트 편집 (15차)

업무 대시보드의 콘텐츠 단계에서 등록된 chart-preset 목록을 선택하고 예시 데이터 및 옵션을 JSON 객체로 수정한다. 프리셋 id와 데이터는 URL의 chart/chartData로 복원하며 `content.charts`를 통해 기존 Core에 전달한다. 차트 데이터 형태를 웹에서 재정의하지 않고 Core 검증을 적용한다. 기본 차트로 되돌릴 수 있다. 잘못된 JSON/전송 길이 초과는 미리보기·내보내기를 차단한다. 현재 Studio 편집기는 한 개의 사용자 선택 차트를 지원하며 Core의 다중 차트 조립 기능은 API에서 그대로 사용할 수 있다.

### Studio 다중 차트 및 입력 폼 (15차 추가)

- 기존 단일 chart/chartData URL과 새 charts 목록을 함께 지원하되 혼용은 거부한다. 한 요청에 최대 6개, 개별 JSON 2,000자, 목록 6,000자 및 기존 렌더 토큰 상한을 적용한다. 차트의 순서·개별 데이터는 Core content.charts에 전달한다.
- 프리셋 선택, 추가·삭제·예제 복원과 제목·설명·단위·범주·숫자 계열의 직접 입력을 제공한다. 복잡한 구조와 기타 옵션은 JSON으로 편집한다. 숫자나 구조 검증은 Core가 담당하고, 잘못된 목록은 부분 조립하지 않는다.

### 갤러리와 Studio 차트 연결 (16차)

- Explore 차트 비교는 기존 동일 데이터 모드와 프리셋별 등록 예제 모드를 제공한다. 후자는 수치 비교가 아닌 형태·레이아웃 비교이며, 모든 등록 형태를 동일한 매출 배열로 제한하지 않는다.
- 비교에 성공한 차트는 정확히 같은 프리셋·데이터·재료 상태로 Studio 콘텐츠 단계에 연결한다. 차트 선택지는 Studio와 같은 Core 재료 조회를 사용한다. 카탈로그 차트 카드에는 등록 예제 기반 실제 조립 시험 링크를 추가한다.
- Core 조립 거부는 기존과 동일하게 표시하며 카탈로그 등록이나 독립 미리보기를 페이지 조립 성공으로 해석하지 않는다.

### 통합 회귀 감사 (17차 일부)

- 등록 예제만 포함한 카탈로그/Explore 전달 링크에서도 편집 폼에 Core 예제와 명시 오버라이드를 합친 값을 표시한다. 실제 편집한 필드만 URL 오버라이드로 저장하며, 잘못된 JSON은 예제로 덮지 않는다.
- 기존 49개 성공 패밀리 id를 회귀 테스트에 고정해 하나라도 실패하면 검사 실패로 처리한다. 신규 성공은 허용하고 전수 실측 결과를 출력한다. 계획 전용 감사의 개별 verified 값도 null로 표시한다.
- 실행 검증 및 재료 커버리지 생성물 재생성은 미완료 상태다. Core 배치 동작을 변경한 뒤에는 `npm run coverage:materials`로 실제 성공/실패 기준선과 manifest를 재생성하고 `npm run coverage:materials:check`로 일치 여부를 확인해야 한다. 수치를 수동으로 변경하지 않는다.

### 실측 증거 수집 (17차 후속)

`Page assembly audit`는 수동 실행 또는 해당 workflow 변경 시에만 차트 전수 조립(엄격 모드)과 목적 패밀리 전수 탐색(측정 모드)을 독립 실행한다. 각각 실제 검사 SHA, JSON 상세 결과, 요약을 보존한다. 목적 패밀리 미지원 경로는 보고하되 실행 자체의 성공을 전체 패밀리 지원 성공으로 해석하지 않는다. 기본 Verify에 전수 감사를 추가하지 않는다. 기존 material-coverage 작업은 한 번 재생성한 두 생성물의 Git 바이트 차이를 검사하고, 재생성에 성공하면 기준선과 manifest를 SHA별 artifact로 보존한다. 차이가 있으면 기존대로 실패 처리한다. 생성물은 자동 커밋하지 않는다.
