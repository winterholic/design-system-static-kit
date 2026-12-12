# EXP-06A · 공간형 좌석·위치 작업 공간

기준 main 8c05b4dec190ad6d6d58071b6410a2bc92695ce7. D23 좌석/예약, D21·D20 위치/물류, D24/D38 재사용 가설. 기존 inspector와 목록은 정보의 접근 가능한 표현에 사용하되 공간 좌표·연결·선택을 새 내부 계약으로 모델링한다. 좌표는 로컬 정수 격자(2~12열, 2~10행), 최대 24 항목, 4 경로. 실제 위경도/지도/거리/길찾기 없음. 좌석은 유일 좌표 및 availability, 접근 가능 여부, 선택 한도 1~4, 선택·해제, 예약/사용 불가 거절. 위치는 좌표 누락을 목록으로만 표시하며 기록된/미확인 경로는 명시 참조 순서만 그린다. 알 수 없는 위치를 0으로 대체하지 않는다. 원본 기록 불변, 선택은 로컬 UI에만 존재. 실제 예약/결제 없음.

실제 Core inspector 2개 조립, 기본 Blueprint와 별도 version 1 snapshot replay, canonical runtime source 및 site 복사. desktop 스크롤 가능한 격자, 좌석 접근 가능 필터, 상태·텍스트·선택 트레이·경로 목록, keyboard native buttons 및 narrow list 대안. 원본/선택 상태 구별. 공개 목적 재료 및 Studio 미등록. 실제 CI, 외부 레퍼런스, 두 도메인 미감 및 D01~D12/G0~G8 승인 대기. EXP-06B: Studio/export 및 시설 도면 범위 검토. EXP-06 체크 유지.

## EXP-06B · 시설 관제 및 Studio

D38 시설 견본은 기존 공간 좌표·선택을 재사용하되 정상/경고/장애/미수집의 독립 의미를 사용한다. 누락 좌표, 상태별 필터, 원래 관측 기록 불변, 실제 센서/설비 제어 없음. 숫자 위치 표식과 목록 대응, 상태 텍스트, 접근 가능 좌석 표시, 선택 트레이를 보강한다. assembleSpatial 공개 package service, /studio/spatial, /platform/spatial, 4개 견본과 HTML/JSON/base Blueprint 정확한 재생, mode/device 선택, canonical runtime. 실제 CI 및 미감 검토 대기. 공개 목적 ID/실제 지도·시설 도면 배경·예약·운영 API 없음. EXP-06 체크 유지.

## EXP-06C · 시간축과 통합

#29/#30 Verify/Web/handoff 성공. #29 main 병합 이후 #30 공유 export/allowlist/Studio 진입점 충돌. 최신 main 위에 공간형 신규 파일과 두 기능의 공통 계약을 병합한다. 통합 CI 대기.
