# EXP-04A · 서비스 의존 토폴로지의 분리 계약

기준 main 0567ff40fdd914e26b1376aca4e1b60b0baea2b8. #25의 자동화 DAG 및 typed draft를 재사용한다. 자동화 실행 계획은 순환 금지, 관측된 서비스 토폴로지는 순환을 숨기지 않는다. D07/D13 두 과업을 분리한다. 기존 inspector를 실제 Core 페이지에 조립하고, 별도 내부 envelope에서만 그래프·선택 검사기를 향상한다. 기존 D07은 #25의 CI 통과 및 main 병합 근거. D13은 1~8 서비스, 0~56 방향 연결, 유일 ID·존재 참조·중복/자기 연결 거절. 정상/저하/장애/미수집과 관측/미확인 연결을 분리. 상호 도달 그룹을 결정적으로 축약하고 기존 DAG layout을 재사용. 그룹 간 화살표는 실제 연결 방향만 표현, 순환 그룹 내부 전체 링크는 텍스트 상세로 유지. 연결로 장애 원인이나 전파 추정 금지. 색 외 텍스트, 키보드 선택, 좁은 폭 목록, 스크롤 영역. JS 없을 때 Core 기본 문서. 동일 snapshot으로 향상 HTML replay, 일반 Blueprint는 기본 문서. canonical runtime 생성 및 drift 시험. 새 공개 ID/Studio/API 없음. 외부 사례 조사·미감·Core/Chromium CI 필요. 다음: 공통 graph 계약/Studio integration 및 두 도메인 교차 검증. EXP-04 체크 유지.

## EXP-04B · 공통 배치 및 공개 Studio

DAG의 레이어 계산을 directed-layer-model로 추출하고 기존 planAgentGraph 이름은 호환 재수출한다. 관측/미확인 링크를 모두 포함한 순환 가능 그룹과 관측 링크만으로 확정된 상호 도달 그룹을 구분. 공개 package service assembleServiceTopology({preset,mode}|{version:1,mode,input})는 기존 봉투를 사용한다. 합성 견본의 단일 원천, /studio/topology 및 /platform/topology, 실제 격리 미리보기/모드/폭/HTML/관측 기록/기반 Blueprint 다운로드, 정확한 Web/Core replay 비교 시험. 기존 Studio 컴포넌트와 렌더 URL 계약 재사용; 범용 편집·공개 목적 ID·REST/MCP/CLI·외부 참조 및 미감 승인은 아직 아님. EXP-04 체크 유지.
