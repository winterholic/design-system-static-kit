# EXP-05A · 공통 시간축 / 프로젝트·예약·미디어

기준 main 0567ff40fdd914e26b1376aca4e1b60b0baea2b8. D09/D23/D35, D39 재사용 가설. 기존 form.schedule는 입력, work.workflow-steps는 현재 단계, inspector는 읽기 상세이며 구간 길이·겹침·트랙을 표현하지 않는다. 기존 inspector 두 개의 실제 Core 조립을 기본 문서로 유지하고 내부 version 1 snapshot 향상 후보를 구현한다. 신규 공개 목적 ID는 없음.

- 반열린 [시작,종료) 정수 구간. 프로젝트/예약은 고정 UTC offset의 명시 origin + 분, 영상은 상대 초. 최대 6트랙·12구간·24축 구간, 날짜 검증과 참조·순환 거절. DST/IANA timezone 변환·재귀 예약·milestone 0길이·원격 실행은 미지원.
- 안정적인 시작/종료/ID 정렬과 lane packing. 프로젝트 병렬 작업은 충돌 아님; 선행 종료 전 시작을 별도 검토. 예약 동일 자원 중첩(취소 제외), 영상 동일 트랙 겹침을 각각 표시. 경계 접촉은 충돌 아님. 잠긴 트랙·빈 트랙·결측 미디어 명시. 배치 변경이나 실제 예약/미디어 재생 없음.
- sticky track label, 실제 구간 비율, 상태+텍스트, 키보드 선택, inspector, 좁은 화면 목록 대안, 영상 로컬 playhead. 시각 패밀리 토큰 재사용; 향상 UI의 사람 미감·접근성 실측 검토 필요.
- 기존 Core 기반 Blueprint, 별도 snapshot replay, canonical runtime 문자열 생성/검사 및 site 사본. 실제 CI/Chromium 대기. EXP-05B: 공개 Studio/조립 및 편집 계약 검토. 외부 레퍼런스 조사와 D01~D12/G0~G8 미완료, EXP-05 체크 유지.
