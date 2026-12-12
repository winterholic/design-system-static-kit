# EXP-02A · API 관측 작업대 재사용 연결

기준 main d55f3105eae7f2e2770fd03c5f0b21847728bef2. EXP-01D는 PR #20 Verify/Web/handoff 3개 성공 후 병합됐다. EXP-01E는 독립 후보 #21에서 생성물 검증 중이다.

## 과업과 구조
기존 D05 파일럿은 요청 inspector 하나를 2칸 이상 필요한 insights grid에 넣고 detail에 log를 넣어 실패했다. 의미 없는 filler나 격자 최소 칸 완화 대신, 실제 필요한 요청·응답 inspector 두 개를 같은 grid에 배치하고 관측 이벤트 표를 detail에 배치한다. KPI는 결과/HTTP 상태/경과 시간/이벤트 수에서 계산한다. pending과 HTTP 오류·timeout·전송 실패를 분리하고, 기록 없는 이벤트는 표를 만들지 않고 응답 panel에 명시한다.

새 public ID나 generated material 변경 없이 기존 public assembleDesign 요청을 만드는 내부 adapter다. 경로는 URL 대신 template, 헤더는 이름만 허용하고 값은 항상 [redacted], raw body/log는 계약에 없다. log는 고정 이벤트 코드와 elapsed timestamp를 사용한다. 관측하지 않은 상태/로그를 생성하지 않는다. 합성 trace 전용이며 범용 보안 필터나 실제 HTTP 실행기가 아니다.

## 검증
- 실제 D05 timeout/success/pending fixture, light/dark assembly, 요청·응답 마커, 관측 로그 수, 미확정/마스킹, JSON export byte replay 테스트.
- Chromium 390/1280/1440/1600에서 패널 분리, 긴 경로, overflow, 빈 이벤트, 스크린샷 테스트.
- 원래 단일 inspector D05 실패를 일반적으로 해결한 것은 아니다. 편집형 헤더, 요청 보내기, 응답 body, trace timeline, resize, IDE panel binding, Studio 공개 입력 및 사람 미감 리뷰 미완료. EXP-02 체크 유지.
- 로컬 git DNS 제한으로 Core/Chromium 실행은 PR CI에서 확인한다.

## EXP-02D Studio 견본 진입

기존 단일 purpose-component 조립 state를 억지로 확장하지 않고 `/studio/workspaces`에 이종 목적 재료를 함께 쓰는 읽기 전용 API 견본 진입을 추가한다. 실제 Core 조립 결과·기존 render route·HTML/Blueprint byte replay를 사용하며 실패 시 export 차단. 웹은 공개 service 경계만 호출하며 합성 요청 데이터는 Core adapter parity 테스트로 고정한다. 3개 상황·light/dark·기존 목적 상세로 이동 가능. arbitrary multi-component editing, IDE enhanced binding export, actual network, 디자인/브라우저 검증은 미완료. 기존 Studio 흐름과 public IDs 변경 없음.

## 통합 보완

#22 Core/Verify 통과, Web 483 pass/1 skip/1 fail. 새 workspace E2E는 Next navigation 직후 이전 light 요청을 읽었다. URL만 기다리지 않고 실제 data-request의 시나리오·모드·컴포넌트 일치를 대기한다. #23 main 669f62ec의 IDE 읽기 전용 모델을 같은 Studio 경로에 합쳐 중복 #24 경로를 대체한다. CSS/Manifest export 추가. 동적 편집 및 extension envelope는 아직 공개하지 않는다.

후속 Web run 48934607115: 경계 검사에서 합성 IDE 경로 src/services/... 문자열을 Core 내부 경로로 판정했다. 합성 프로젝트를 app/services/...로 변경하고 parity 입력도 동일하게 구성한다. 경계 규칙은 그대로 유지한다.

run 48951036609: Verify/경계/빌드/레이아웃 성공, Web E2E에서 scenario 변경 전 이전 scenario의 다크 링크를 눌렀다. 실제 새 요청의 KPI를 확인한 뒤 모드 변경하고 최종 요청을 대조하도록 수정한다. 서비스 구현 및 검증 기준은 유지.
