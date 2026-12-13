# Static Kit 작업 계약

## 제품을 조립하는 에이전트

1. `npm run kit -- templates`, `themes`로 선택지를 보고 `site/v1/catalog.json` 또는 `src/catalog/`를 읽는다. 값은 카탈로그에 있는 것만 쓴다.
2. 가까운 템플릿으로 시작한다: `npm run kit -- init <template> my.json [theme]`. 방향 → 테마 → 팔레트 후보 → 셸·서체·밀도·모서리 등 축을 목적에 맞게 고른다. 후보가 같은 디자인만 나오지 않게 팔레트와 축을 번갈아 고른다.
3. `npm run kit -- validate my.json` → `build my.json --out <managed-directory>` → `check <managed-directory>`를 실행한다. 오류의 경로와 규칙 ID(예: `AXIS_BAN X01`, `PAGE_REQUIRE`)를 읽고 카탈로그 안의 대안으로 고친다.
4. 생성 HTML/CSS를 손으로 고치지 않는다. 모르는 속성을 추가하거나 CSS escape hatch를 만들지 않는다. 금지 조합을 우회하려고 다른 값을 흉내 내지 않는다.
5. 규칙이 잘못됐으면 재현 입력과 화면 근거를 남겨 카탈로그 개정으로 처리한다. 임의로 오류를 무시하지 않는다.
6. 1.x 입력은 `kit migrate`로 변환한다.

## 시스템을 개발하는 에이전트

`docs/adr/0001-catalog-compiler.md`, `docs/adr/0002-axes-bans-page-types.md`, `docs/architecture.md`, `docs/governance.md`를 먼저 읽는다. 문법은 `src/catalog/`에서 수정한다. 새 축 값은 구현표(`src/styles/base.mjs`)와 enum을 함께 둔다. 새 금지 조합은 `uses`·`why`·`source`·`fix`를 적는다. 신규 동작은 실패하는 계약 테스트부터 쓴다. 조립 플랫폼(`src/platform/`)을 다루면 `docs/adr/0012-assembly-platform.md`와 `docs/platform/wbs.md`의 파일 소유를 먼저 읽는다. UI는 Chromium에서 검사한다(`npm run test:browser`). `npm run verify`를 실행하고 산출물(`site/`, `docs/*.html`, `docs/evidence/`)을 재생성해 함께 커밋한다. 카탈로그/검사기의 권한 우회 방지 한계를 숨기지 않는다. 사용자 승인이나 미감을 보증했다는 기록을 만들지 않는다. 동료 저장소(AGPL-3.0)의 코드·토큰·CSS·문구·아이콘은 복사하지 않는다.

## 표현 범위 확장 / 디자인 백과사전 (2026-12-12)

신규 컴포넌트·레이아웃·시각 패밀리·페이지 작업은 [로드맵](docs/dev/material-expansion-roadmap.md)과 [EXP 백로그](docs/dev/material-expansion-backlog.md)를 먼저 읽고 해당 수직 단위 및 G0–G8 / D01–D12를 따른다. 수량 채우기, 색만 바꾼 재료 복제, 전시용 견본을 조립 가능으로 과장하는 일을 금지한다. 기존 계약·WBS 우선. 실제 디자인 검토와 자동 검증은 분리한다. 승인된 작업 범위는 매번 별도 승인을 요구하지 않고 의미 있는 단위로 검증·커밋·푸시·기록 갱신한다.

## 작업 단위 및 통합 비용 (2026-12-13)

승인된 EXP 범위는 독립적인 작은 PR을 계속 생성하기보다 같은 도메인군의 계약·모델·렌더·Studio·내보내기·회귀·문서를 큰 수직 후보로 묶는다. 공유 service index/allowlist/Studio 링크/생성물 경계를 한 통합 담당이 처리한다. 이미 열린 후보는 blob/변경을 보존하고 통합 후보의 정확한 SHA가 검증된 후 대체 여부를 기록한다. 동일 파일 충돌·실제 CI 실패는 좁게 해결하며 검사를 생략하지 않는다. 미감/공개 재료/채널/배포는 별도 증거로 추적한다. 독립 작업을 미완료 검증 때문에 불필요하게 중단하지 않는다.

## 외부 디자인 재료 흡수 / EXT (2026-12-13)

외부 UI 라이브러리·행동·모션·셰이더 도입 작업은 [EXT 로드맵](docs/dev/external-materials/README.md), [실행 백로그](docs/dev/external-materials/backlog.md), [출처 조사 큐](docs/dev/external-materials/sources.md)를 먼저 읽는다. 공개 소스의 고정 SHA/파일/의존성/자산 권리와 내보내기 고지까지 확인하기 전에는 복제·포팅·번들·공개 등록 금지. 기존 WBS의 internal/MIT allowlist를 우회하지 않으며 Apache-2.0 등은 명시 계약 개정 후 허용한다. 제한 소스의 일반 아이디어를 독립 구현할 때도 원문·보호 표현·파생물 복제 금지. EXT는 EXP의 기존 재료·견본과 대조하여 재사용 우선, 수량 부풀리기 금지. X0–X8과 기존 G0–G8 및 정확한 SHA 검증, 성능·reduced-motion·cleanup·재현성·CSP·출처 고지를 적용한다. 승인 범위 내에서 큰 수직 pack으로 연속 작업하고 독립 완결 단위마다 커밋·푸시·ledger 갱신한다. 설계/권리 판단이 필요한 항목만 보류하고 나머지 독립 작업은 진행한다.
