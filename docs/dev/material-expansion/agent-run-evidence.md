# EXP-03A · AI 대화 및 에이전트 실행 기록의 근거 모델

기준 main 669f62ec6fde34b8b00a397a0837042bc6ccea09. D06/D07, EXP-03 첫 단계. 기존 chat은 me/them의 평면 대화, comment-thread는 댓글 제출, approval-panel은 로컬 버튼 시연, workflow-steps는 단일 현재 위치를 나타낸다. 이들을 실행 증거로 오인하지 않는다. 순서/참조/승인 제약을 갖는 읽기 전용 snapshot을 먼저 정의하고, 공개된 table.inspector 2개와 table.log-viewer를 실제 dashboard-grid Core 조립에 사용한다.

- 제한된 단계/이벤트/메시지/출처/첨부; 고유 ID, 의존 순서(순환·누락 거절), 단조 시각, 승인 전 실행/종료 후 실행/완료 주장 거절.
- 대기/승인대기/승인됨(실행 전)/실행/완료/실패/거부/취소 구분. 병렬 단계의 상태는 각각 표시하고 활성 상태가 있더라도 실패·거부·취소 건수를 숨기지 않는다.
- 인용은 존재하는 출처 ID만 허용하며 첨부의 사용 가능 상태를 구분한다. 기록 없음은 가짜 이벤트나 출처를 만들지 않는다. 인용 연결은 출처의 진실성 검증이 아니다.
- 기존 Core 표준 Blueprint 재생과 responsive browser 검증 작성. 내부 후보이며 신규 목적 ID, 공개 Studio, 실제 AI 호출, 도구 실행, 승인 부작용, 그래프 편집, streaming, rich segment renderer, 모델 비교는 아직 아니다.
- 다음 EXP-03B: 대화 세그먼트/근거 상세의 실제 읽기 계층과 로컬 승인 시연을 분리하고, 03C 실행 DAG 시각화 및 키보드 대안, 03D 두 도메인 Studio/export/등록 검사. EXP-03 완료 체크 유지.

순수 모델 smoke는 수행. Core·Chromium은 CI 검증 필요. 외부 사례 출처 및 미감 승인 또한 미완료.

## EXP-03B · 대화·근거 상세 및 승인 시연

03A의 실제 Core 검사기 두 개/로그 보기 조립을 기본 문서로 유지하고 내부 version=1 envelope에서만 DOM 향상을 적용한다. 메시지 순서·역할, 인용 버튼→해당 출처 disclosure 및 키보드 포커스, 첨부 상태, 단계별 기록 이벤트. 승인 대기 단계에만 로컬 선택/초기화 UI를 제공하며 기록된 상태·로그·KPI에는 손대지 않는다. HTML 대신 textContent, script JSON escaping, 실제 모델/툴/network 호출 없음. JavaScript 미실행 시 Core 기본 검토 문서가 그대로 남는다. replay는 동일 input/mode를 재조립하므로 독립 base Blueprint와 binding을 임의 결합하지 않는다. 표준 Blueprint는 여전히 기본 문서만 표현하며 향상 envelope는 공개 계약 아님. 브라우저 및 replay 시험 추가, 신규 ID 없음. 실제 CI/미감 확인 전 완료 처리 금지.

## EXP-03C · 실행 DAG와 노드 인스펙터

기존 순서 검증 모델에서 실제 선행 의존성만 추출하고 longest predecessor depth/입력 순서로 결정적인 레이어·행을 계산한다. 분기/합류/실패한 선행 단계 때문에 대기하는 노드의 fixture 추가. 네이티브 노드 버튼으로 선택, 선행·후속 단계/승인 필요/실제 이벤트 수 표시, 기록 이동 및 포커스, SVG 연결선은 장식이며 상태를 변경하지 않는다. 좁은 화면에서는 순서 목록과 명시적 선행 텍스트로 전환하고 그래프만 지역 스크롤 허용. 내부 envelope 재생 유지, 표준 Blueprint에는 향상 그래프 미포함. 그래프 편집, 포트 타입, 노드 추가/삭제 및 실제 실행은 미지원. 순수 모델 smoke 및 runtime 문법 확인; Core/브라우저 CI 필요. EXP-03 완료 체크 유지.

## EXP-03D · 공개 서비스 및 Studio 견본 연결

공개 package service 진입점에 assembleAgentRun({preset,mode}) 및 assembleAgentRun({version:1,mode,input})을 추가한다. 기존 ok/fail/guard 봉투와 Core quality gate 유지. 합성 입력 원천은 Core 내부에 한 번만 정의하고 tests fixture는 재수출한다. /studio/agent-runs에서 승인 대기·분기 실패·거부·도구 실패·기록 없음 다섯 견본, 모드/폭, 실제 격리 iframe, 기존 목적 재료 상세 링크, HTML 및 version=1 실행 기록 JSON 다운로드, 기반 Blueprint 별도 제공. /platform/agent-run GET은 허용된 preset/mode/part만 받고 임의 input을 URL로 받지 않는다. HTML은 같은 서비스 출력 바이트 그대로 제공; JSON 재생은 전체 향상 문서 재조립, 표준 Blueprint는 기본 문서만. 신규 재료 ID·REST v1/MCP/CLI 명령 등록·범용 그래프 편집·모델 비교는 미완료이며 EXP-03 체크 유지. 실제 CI/시각 승인 필요. 기존 /studio/workspaces(#22)와 경로 충돌하지 않도록 별도 진입점을 사용한다.

## EXP-03E · 계획 초안 편집과 모델 비교

기록된 DAG는 변경하지 않고 별도 typed draft(nodes 1~8, edges 0~24, control/text/json/none 포트)로 파생한다. 추가/이름 변경/삭제/연결/해제를 원자적으로 검증, 중복/포트 불일치/순환/연결된 노드 삭제를 거절한다. 네이티브 폼·JSON 복사·초기화와 기존 graph/로그 상태 불변 테스트. 초안은 메모리 내 로컬 상태이며 내보낸 실행 기록 JSON에는 반영하지 않는다. 두 모델 비교는 하나의 프롬프트에 대응하는 제공 기록만 조립하고 완료/실패/대기/취소, 0과 미측정 null을 구분한다. 기존 Core 검사기 두 개와 표준 Blueprint replay 사용. 비교는 아직 공개 Studio 선택지에 등록하지 않았으며 모델 호출/품질 순위/비용 추정 없음. 노드 포트는 단일 입력/출력 원형, 캔버스 드래그 및 영속화는 미지원. 순수 모델 smoke와 문법 확인, 실제 Core/브라우저 CI 미완료.

## EXP-03 통합 점검

run 48953306214 generated 실패: 공식 build가 src 전체를 site/src로 복사하나 신규 서비스 진입점 및 가족 모듈의 사본 누락. scripts/build.mjs의 실제 cp 계약에 맞춰 11개 소스 파일의 동일 바이트 사본을 반영한다. 8개 DAG의 최대 28개 연결이 기존 run 모델에서 허용되므로 초안 상한도 28개로 정합화하고 최대 그래프 회귀 시험을 추가한다. build 재현성은 실제 CI 재검증 필요. 전체 EXP-03 체크는 유지.

run 48954130830: generated/material-coverage/static-browser general 및 families 성공. core-tests 단일 실패는 공개 service callable allowlist의 assembleAgentRun 누락. 명시적 API 추가를 계약 검사에 반영하며 hostile input 및 정식 envelope/replay 검사를 확대한다. 기존 목록의 다른 함수나 버전은 변경하지 않는다.

run 48955599850: Verify 및 layout quality 성공, Web E2E에서 정확한 standalone 바이트 비교 실패. Next 번들에서 향상 runtime의 Function.toString()이 압축/변형된 것이 원인. authored 함수를 Node에서 canonical 문자열 모듈로 생성하고 runtime assembly는 정적 문자열만 읽는다. generator --check, static site copy 및 실제 출력 내 포함 검사 추가. 기존 Web E2E의 엄격한 전체 HTML 비교를 유지한다. generator: node scripts/generate-agent-runtime.mjs. 실제 CI에서 재검증 필요.
