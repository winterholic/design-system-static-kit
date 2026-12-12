# EXP-02B · IDE 파일·초안·진단 연결

기준 main d55f3105eae7f2e2770fd03c5f0b21847728bef2. 기존 D04 tree/diff/log 실제 Core 조립을 그대로 활용하고, 내부 extension envelope에 식별자 기반 상호작용을 추가한다. 기존 125개 공개 ID나 생성물은 변경하지 않는다.

- 파일 경로를 계층으로 구성하고 renderer preorder와 파일 ID를 결속한다. 같은 파일명이 다른 폴더에 있어도 표시 문자열로 선택하지 않는다. DOM 구조 불일치 시 연결하지 않는다.
- 선택 파일 기준 코드/초안/기록된 진단을 갱신한다. 파일별 초안은 로컬 메모리에서 유지하며 초기 초안으로 복원 가능. 로그는 해당 파일의 관측 스냅샷만 보여 준다. 실행·저장·빌드 성공을 주장하지 않는다.
- 데스크톱 탐색기 너비 22–42% native range (마우스/키보드), 좁은 폭에서는 1열. 기존 tree 키보드 동작을 재사용한다.
- 기본 Blueprint는 표준 Core replay, 내부 binding envelope로 enhanced standalone의 byte replay를 별도 제공한다. public Blueprint/Studio/REST/MCP에 extension을 등록하지 않았다. 임의 중첩 split, 탭, 문법 강조, 실제 저장/실행, 전문 작업대 공개 등록과 디자인 리뷰는 미완료.
- 모델 반례, 스크립트 escaping, 실제 Core 조립과 replay, Chromium 파일 전환/초안 보존/리사이즈/좁은 폭 검사 추가. 순수 모델 smoke만 실행 가능. 전체 CI 확인 후 병합 판단. EXP-02 체크 유지.

## EXP-02C 공통 구조

분할 너비와 탭 선택을 DOM-only 공통 runtime으로 분리하고 IDE가 실제로 재사용한다. 선택된 탭의 aria/roving focus/keyboard/hidden을 일치시키며 초안과 비교 간 전환에도 draft를 유지한다. API에서도 동일 split을 사용할 수 있도록 기존 inspector 실제 조립을 이용한 별도 브라우저 검증을 추가한다. API 제품 adapter 자체 연결은 #22 병합 이후 수행한다. 공개 ID 추가 없음. 기존 Core browser 게이트 유지.
