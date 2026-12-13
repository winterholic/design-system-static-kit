# EXP-12/13 · 전문 디자인 백과사전과 조립 보드

45개 기존 합성 견본의 메타데이터를 7개 서비스 원천에서 직접 파생한다. 40개 도메인 과업과 필요한 재료/반례를 기존 백로그로부터 목록화한다. 22개 과업 견본 후보, 15개 참고용 연결, 3개 직접 연결 없음: 신규 완성 페이지 수나 도메인 완료율이 아니다. 기존 ERP/API/IDE 경로는 별도 링크. 기존 공개 재료/Blueprint 계약은 변경하지 않는다.

전시/Library/일반 Studio → /studio/library → 검색·표현군·도메인 → 실제 견본 미리보기/전문 Studio 또는 보드 선택 → 2~3 독립 원본 문서의 HTML/재생 JSON/패널 기록 export. 목록은 조립 없이 읽고 선택한 미리보기/보드만 조립한다. URL에 검색·필터·선택·순서·모드·배치를 유지하며 사용자 제공 CSS/HTML/URL은 받지 않는다. /platform/workspace-specimen, /platform/workspace-board는 고정 ID와 엄격한 query만 허용한다. Core listWorkspaceSpecimens/assembleWorkspaceSpecimen/assembleWorkspaceBoard. 6개 과업별 보드 견본은 독립 문서를 sandbox srcdoc으로 결합하며 상태/데이터/ID를 병합하지 않는다. 기본 Blueprint는 각 패널의 원본이며 통합 페이지 Blueprint가 아니다. 동일 HTML replay, 경계·반례·브라우저 동작 검증을 추가했다. 실제 통합 페이지 단일 DOM/공유 상태, 40개 완결 페이지, 85개 템플릿 재검토, 미감 및 REST/MCP/CLI 일반화는 미완료. #43 이후 통합 CI 확인 필요.

## Web 접근성·탐색·메모리 보강

이전 #44/#45 Web E2E는 492개 통과 후 domain select 접근 가능한 이름을 찾지 못해 실패했다. select/input과 레이블을 명시적 id/htmlFor로 연결하고, 선택한 실물 미리보기를 45개 목록 위에서 즉시 보이도록 이동했다. 검색·도메인·재생·보드 순서 변경은 기존 테스트에서 실제 확인한다. 서버 캐시는 기존 24개 상한 외 직렬화 UTF-8 기준 8MiB 상한 및 LRU를 적용한다(실제 heap 용량 보증은 아님). 큰 응답은 반환만 하고 캐시하지 않는다. 실패 응답은 캐시하지 않는다. 기존 독립 문서 및 정확한 출력 계약은 유지한다. 재검증 대기.

## 보드 순서 회귀 재검증

#44/#45의 Web 로그에서 일반 E2E 492 통과/1 실패, 순서 변경 직후 기존 export 링크 순서가 관측되었다. 실제 링크 계산은 swap을 수행하므로 Next 비동기 탐색 완료를 기다리지 않은 테스트 경쟁을 우선 수정한다. URL의 순서와 서버 렌더된 replay 링크의 순서를 각각 확인하고 변경된 HTML까지 Core replay와 대조한다. 실제 제품 오류 여부 및 재검증 결과는 신규 CI에서 확정한다. 기존 검사를 제거하거나 기대 순서를 완화하지 않는다.
