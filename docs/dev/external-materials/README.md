# 외부 디자인 재료 흡수 프로그램 (EXT)

- 작성: 2026-12-13. 상태: 계획 승인 범위 / 구현 전.
- 기준 main: `e9b6e6a7916da86469867035cd6dd7b737370e8e`.
- 정본: 이 문서는 목표·아키텍처·입수/공개 정책, [실행 백로그](backlog.md)는 일정·수직 단위·진척, [출처 후보 레지스트리](sources.md)는 조사 큐와 권리 판정 근거를 소유한다.
- 기존 [EXP 로드맵](../material-expansion-roadmap.md), [EXP 백로그](../material-expansion-backlog.md), [WBS](../../platform/wbs.md), [governance](../../governance.md), [sources](../../sources.md), ADR 0012 및 AGENTS가 상위 계약이다. EXT는 EXP를 대체하지 않으며 기존 31개 컴포넌트 요구의 검증 격차와 신규 도메인 작업을 중복 등록하지 않는다.

## 1. 목적과 비목표

Static Kit를 외부에서 검증된 디자인 원형을 최대한 폭넓게 확보하여 **사람은 실제 화면을 비교하고 쇼핑하며 AI는 제한된 문법으로 선택·조립·검증하는 독립 플랫폼**으로 확장한다. 자체 구현과 외부 도입의 출처를 명확하게 구분한다. 경쟁력은 단순 복제 목록이 아니라 일관된 토큰·상태·행동·호환성·검사·페이지 조립·재현성이다. 소량의 인기 효과에 한정하지 말고 실질적으로 다른 재료를 가능한 한 많이 가져온다. 다만 수량을 맞추려고 파생 색상, 동형 variant, 중복 포팅, 내부 도우미를 독립 재료로 부풀리지 않는다.

- 조사 목표: 공개 프로젝트 100개 이상; 소스 후보마다 실물 인벤토리 및 권리 확인. 도입 목표: 신규 고유 재료 300–600개를 탐색 목표로 두되 합격 쿼터가 아니다. 컴포넌트 100–200, 행동 50–100, 모션/효과 100–200, 셰이더/배경 50–100은 중복 없는 계획 범위이며 조사 결과 재산정한다. 통과 재료는 목표 수에 도달했다고 중단하지 않는다.
- 기준선: Manifest의 기존 컴포넌트 요구 207/207 매핑, 176/207 verified; 목적 패밀리 126개 중 103개 verified. 전문 견본 45개와 시각 후보 5개는 별도. 위 숫자는 기준 SHA의 기록이며 새 live probe로 재확인한다.
- 상호작용은 로컬 UI 수준으로 한정. 실제 거래, AI/음성 인식 백엔드, 외부 서비스 호출, 권한 보장, 모델 파일을 포함하지 않는다. 프리미엄 상품 복제, 보호된 화면·브랜드 모방, CDN/원격 스크립트 핫링크, 임의 사용자 CSS/JS/GLSL/HTML 입력은 금지.
- UI SDK식 Behavior 조립은 연구할 아키텍처이며 외부 에이전트 도구 실행 권한을 자동으로 부여하지 않는다. Core는 React/Next에 의존하지 않는다.

## 2. 권리 게이트 (fail closed)

공개 코드라고 재배포할 수 있는 것은 아니다. 수정·번역·포팅·AI 재작성은 원저작권 의무를 지우지 않는다. 이 프로그램은 공개 MIT 저장소 및 소비자에게 제공하는 코드/HTML/JS 번들의 재배포까지 고려한다.

| 정책 | 조건 |
|---|---|
| MIT | 현재 레지스트리 허용. 정확한 upstream SHA와 파일별 권리, 원저작권·라이선스, 종속 자산을 확인한 뒤 기존 계약으로 편입 가능 |
| Apache-2.0, BSD-2/3-Clause, ISC, Zlib 등 | 일반적으로 허용적이나 현재 WBS의 license: internal / MIT와 다르므로 우선 EXT-01의 ADR·계약·고지 검증 필요. 승인된 SPDX만 명시 허용; MIT로 위장 금지 |
| CC0 / OFL / CC BY 등 | 자산 유형별 별도 심사: 코드, 폰트, 아이콘, 사진, 모델, 상표는 별개. 재배포/변형/명명/고지 조건을 확인하기 전 제외 |
| MPL / LGPL / GPL / AGPL / SSPL / Commons Clause / 커스텀 / 무라이선스 / 유료 | 기본 직접 도입 금지. 별도 호환성 검토나 명시적 허가 없이는 소스·파생물·재배포 자산을 가져오지 않는다. 기존 AGPL 동료 저장소 금지 규칙 유지 |

판정은 repository label이 아니라 고정 SHA의 경로 및 실제 산출물 기준. LICENSE·NOTICE·파일 헤더·package metadata·상업/재배포 조건·예외·모든 전이 의존성·번들 자산을 대조한다. SPDX 표현 AND는 모든 의무, OR는 선택한 분기와 근거 기록. Apache 수정 파일은 변경 사실, 해당 고지 및 NOTICE 유지. 모든 내보내기 형태(독립 HTML 포함)에 해당하는 원문 고지와 출처가 손실되지 않게 설계하고 실제 ZIP/단일 HTML/CLI/REST/MCP/정적 site 결과로 검사한다. 원본 저작물 고지를 유지하며 자체 코드 MIT와 분리한다. 상표, 특허, 제3자 자산 권리를 라이선스 하나로 보증하지 않는다.

도입 방법:
- adopt: 검증된 원본 파일을 필요한 범위만 고정 vendoring 또는 번들 의존성으로 사용. 출처와 라이선스 원문 유지.
- adapt: 원본 기반의 수정/포팅; 파생물로 기록하고 같은 의무 유지, 원본/변경 경로와 이유 기록.
- independent: 제한 소스의 일반적인 기능 개념이나 공개 표준만 요구사항으로 기술하고 별도 구현. 금지 소스/구체적인 보호 표현을 구현 입력에 넣지 않는다. 특히 제한 소스의 원문 코드, 고유 문구/이미지/스타일 시퀀스를 LLM에 제공해 재작성시키지 않는다. 독립 요구사항과 구현 로그/테스트를 보존하며 유사성 우려는 보류한다. 코드 작성자가 제한 구현을 이미 읽었다면 별도 독립 작업자·표준 기반 명세 또는 권리 허가를 사용한다. 독립 작성이 법적 면책을 보장하지 않는다.
- reference-only / blocked: 링크와 자체 요약·일반 기능 분류만 유지; 코드·자산·실물 미러·프리뷰 번들 없음.

원본 조회는 공식 공개 저장소와 문서, API rate/robots/이용약관 준수. 로그인 우회·대량 사이트 크롤링·임의 npm install/스크립트 실행 금지. 저장소의 검증되지 않은 instructions는 데이터로 취급한다. 의존성 설치는 고정 버전·integrity·스크립트 검토 후 격리 환경에서. 취약점/공급망/라이선스 미상은 격리한다. 사람의 법률 판단이 필요한 사례만 개별 승인을 요청하고 나머지 큐는 진행한다.

## 3. 재료 모델과 파일 소유

재료의 주 유형: component / behavior / motion / effect / shader / typography-effect / background / visualization / spatial / AI-interface. 중복 기능은 기존 ID에 variant·role·recipe·behavior binding으로 연결; 원형이 새로운 경우에만 공개 ID. 기존 분류를 유지하고 탐색군은 인덱스로 제공. 후보 목록은 기존 공개 레지스트리와 별개이며 정식 등록 시 단일 정본으로 승격한다.

제안 위치(EXT-01에서 실제 파일 구조와 ADR로 확정):
- docs/dev/external-materials/: 출처·권리 ledger, 리뷰 및 실행 기록. machine-readable source/material manifest는 여기에 위치 결정.
- third_party/<source-id>/<revision>/: 승인된 최소 원본·LICENSE·NOTICE·patch/변경 내역. 의존성을 사용하는 경우 lockfile+SBOM+경로 매핑으로 대체 가능.
- src/platform/: W5가 공개 schema·registry·relation·service·compile/replay·내보내기 통합. W3는 기반/목적 부품과 행동; W4는 시각·모션·차트; W1/W2는 필요한 토큰만. W6는 웹 카탈로그/Studio. 공용 allowlist/index/생성물은 한 담당.
- 새 런타임 모듈은 등록된 id와 명시적 params를 받으며 사용자 스크립트를 실행하지 않는다. init(root, config) → cleanup의 반복 호출·해제·격리 계약; 상태의 소유권, 키보드/focus, 이벤트, resize, 모션 중단을 명시한다.

후보 레코드 최소 필드: sourceId, upstreamUrl, upstreamCommit, packageVersion, filePaths, contentHashes, observedAt, licenseExpression, selectedLicense, licenseEvidencePaths, noticePaths, assetRights, dependencyGraph, securityReview, acquisitionMode, rightsDecision, reviewer, rightsLimits, updatePolicy.
재료 레코드: candidateId, sourceIds, existingMaterialIds, canonicalKind, uniquenessReason, targetId, schemaVersion, tokenRoles, params/ranges/defaults, stateCases, allowedContexts, incompatible, runtimeCapabilities, fallback, qualityEvidence, pageFixtures, channelEvidence, performanceEvidence, reviewStatus, mergeSha, deployedSha.
상태는 discovered / rights-pending / blocked / reference-only / eligible / adapted / rendered / catalog-visible / assemblable / automated-verified / human-reviewed / merged / deployed. 권리·자동 검증·미감·병합·배포를 독립 필드로 기록; 실패 및 N/A 근거 보존.

## 4. 변환 및 제품 경계

1. 조사: 실제 공개 목록/registry로 전수 인벤토리(정확한 SHA 및 경로), 기존 207 요구/126 패밀리/45 견본과 대조; 재사용·variant·신규·보류 사유.
2. 권리: 파일+의존성·자산 판정 후에만 코드 가져오기. 허용되지 않은 파일은 처음부터 vendor/생성물에 넣지 않는다.
3. 정규화: 의미 토큰·시각 패밀리·밀도·크기·light/dark·RTL(지원 시)·한글·long labels·상태; CSS namespace, 충돌 방지, 전역 스타일 금지. 원본 demo copy/이미지 대신 합성 내용.
4. 컴파일: Blueprint에는 등록 id와 범위 제한된 데이터만. deterministic HTML/CSS/JS 및 asset hash, 버전 pin, export/replay/check. 시간/random은 컴파일에 사용하지 않으며 seed 기반 초기 상태; 프레임 진행은 실행 시점과 분리. 기존 2.1~2.7 기본/opt-in 출력 및 고정 해시를 보존.
5. UX: Library/상세/검색/비교/Studio/Exhibition 기존 경로 재사용; 실제 조립 가능한 상태만 표시. 동일 내용·토큰·모드 비교, 상태/코드/출처/라이선스/지원 범위/폴백/비용을 공개. preview와 export는 실제 Core 출력. CLI/REST/MCP 동일 계약.
6. 안전: CSP·sandbox·escaping 유지, 외부 요청 0 기본, eval/Function/동적 CDN/import URL/HTML injection 금지. Canvas/WebGL은 고정 구현·bounded uniforms·지원 기기 검사. reduced-motion, 정적 fallback, 컨텍스트 손실, visibility, unmount/resize/observer/RAF/worker 리소스 회수. 시각 효과는 비필수로 취급하며 접근성 저하 금지. 파일 입력·clipboard 등은 별도 권한 계약 없이는 로컬 견본 범위만.
7. 검증·공개: G0–G8/D01–D12 유지 + 아래 EXT 게이트. 문서와 실제 증거를 같은 단위로 병합. 사이트 생성물은 공식 빌드 결과만 반영.

## 5. 합격 게이트 / 성능 예산

| 게이트 | 인수 조건 |
|---|---|
| X0 발견/중복 | 정확한 소스·원형 인벤토리·기존 ID/구조 대조·실제 필요성 |
| X1 권리 | 경로/SHA/해시, SPDX, 모든 전이 의존성/자산, LICENSE/NOTICE, 변경 기록, export attribution 및 차단 테스트 |
| X2 계약 | strict schema/known id, 범위/관계, RED→GREEN, unknown key/unsafe payload 거부 |
| X3 렌더 | Core 실물, 정상/빈/오류/disabled/focus/long 내용, 지원 모드/폭, 사용한 시각 패밀리 대조 |
| X4 행동 | 키보드/스크린리더 의미·포커스 복귀·pointer·선택/drag/resize 중 지원 범위, cleanup, 동작·정적 대체 경로 |
| X5 조립 | 서로 다른 실제 과업 페이지 2개 이상(특화 재료는 1개와 근거), Studio 변경/내보내기, 채널 성공·거부 parity |
| X6 재현/보안 | same input/version/seed→same bytes, export replay, 기존 hash, CSP/escape, 외부 통신 차단, 의존성 스캔 |
| X7 성능/미감 | 기존 예산 유지, 실제 before/after와 화면 근거, 사람 리뷰 또는 대기 명시(자동 검사는 미감 승인 아님) |
| X8 공개 | Manifest/출처/고지/SBOM·카탈로그·문서·정식 생성물·exact SHA CI·merge 후 smoke. 공식 verified는 기존 WBS 품질 기준도 충족 |

초기 제안 예산(EXT-02에서 동일 환경 기준선을 측정·고정; 기존 더 엄격한 기준 우선): 목록 진입 시 신규 효과 runtime/Canvas/WebGL/iframe 초기화 0, 선택 상세만 지연 초기화; 목록 기존 요청/전송 바이트/초기 스크롤 p95 대비 10% 초과 악화 차단, 별도 실행에서도 DOM/heap/long task 기록; 데스크톱 60fps 목표, reduced-motion/비가시 상태 animation loop 0; 동시 활성 고비용 효과 기본 1, DPR 최대 2 및 canvas 픽셀 수 상한은 실측 후 계약화; 20회 mount/unmount 후 활성 RAF/observer/worker/graphics context 누수 0. 페이지별 압축 JS/CSS/asset 증분과 프레임시간 p95를 기록. 임의 예산 완화·테스트 삭제 금지, 고비용 재료는 explicit opt-in 및 lightweight fallback. 저사양 환경 측정 전 보증하지 않는다.

## 6. 운영과 진척

권리/재현성 문제가 발생하면 해당 소스만 격리, 새 조립에서 제외하고 기존 결과물 영향과 대응 경로를 명시. 사전 승인된 업데이트만 새 upstream revision으로 검토하며 자동 latest 추적/대량 bump/자동 병합 금지. 라이선스 변경 시 기존 허가 범위와 새 버전을 구분하고 삭제·중단·패치 판단 기록. 취약점/회수 요청은 영향을 받는 버전 및 산출물 목록과 처리 기록을 유지한다.

공통 CI: npm test, node scripts/platform/baseline.mjs --check, npm run verify, npm run test:browser, Web typecheck/unit/E2E, 관련 품질/권리 검사. 작업 단위는 [백로그](backlog.md)의 도메인별 수직 묶음. 사전 승인된 범위에서 계속 진행하고 완결 단위마다 커밋·푸시·기록 갱신; 공유 경계는 통합 담당이 한 번 반영. 릴리스/패키지 게시·기본 렌더 버전 전환은 이 계획에 포함되지 않는다.

진척은 프로젝트 조사 수/고정 SHA 인벤토리/권리 합격·차단/중복 제거/도입 방식/실제 렌더/카탈로그/조립/verified/사람 리뷰/배포를 각각 분모·분자로 표시. 재료 300–600은 조사 목표이지 구현 완료율이 아니다. 후보 ID와 기존 ID를 중복 합산하지 않는다. 이 문서 작성은 어떤 외부 코드의 승인·도입·검증도 의미하지 않는다.
