# EXP-03A · AI 대화 및 에이전트 실행 기록의 근거 모델

기준 main 669f62ec6fde34b8b00a397a0837042bc6ccea09. D06/D07, EXP-03 첫 단계. 기존 chat은 me/them의 평면 대화, comment-thread는 댓글 제출, approval-panel은 로컬 버튼 시연, workflow-steps는 단일 현재 위치를 나타낸다. 이들을 실행 증거로 오인하지 않는다. 순서/참조/승인 제약을 갖는 읽기 전용 snapshot을 먼저 정의하고, 공개된 table.inspector 2개와 table.log-viewer를 실제 dashboard-grid Core 조립에 사용한다.

- 제한된 단계/이벤트/메시지/출처/첨부; 고유 ID, 의존 순서(순환·누락 거절), 단조 시각, 승인 전 실행/종료 후 실행/완료 주장 거절.
- 대기/승인대기/승인됨(실행 전)/실행/완료/실패/거부/취소 구분. 병렬 단계의 상태는 각각 표시하고 활성 상태가 있더라도 실패·거부·취소 건수를 숨기지 않는다.
- 인용은 존재하는 출처 ID만 허용하며 첨부의 사용 가능 상태를 구분한다. 기록 없음은 가짜 이벤트나 출처를 만들지 않는다. 인용 연결은 출처의 진실성 검증이 아니다.
- 기존 Core 표준 Blueprint 재생과 responsive browser 검증 작성. 내부 후보이며 신규 목적 ID, 공개 Studio, 실제 AI 호출, 도구 실행, 승인 부작용, 그래프 편집, streaming, rich segment renderer, 모델 비교는 아직 아니다.
- 다음 EXP-03B: 대화 세그먼트/근거 상세의 실제 읽기 계층과 로컬 승인 시연을 분리하고, 03C 실행 DAG 시각화 및 키보드 대안, 03D 두 도메인 Studio/export/등록 검사. EXP-03 완료 체크 유지.

순수 모델 smoke는 수행. Core·Chromium은 CI 검증 필요. 외부 사례 출처 및 미감 승인 또한 미완료.
