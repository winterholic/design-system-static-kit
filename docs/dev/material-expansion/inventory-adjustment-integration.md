# EXP-01E · 재고 편집 목적 패밀리 통합 후보

기준 main ff07277a52714ed34e065021db98dd7eb8ba46fd. EXP-01A의 독립 구현을 범용 편집 스프레드시트라고 부르지 않고 재고 수량 조정 목적 패밀리로 한정한다. 제안 ID: purpose:table.inventory-adjustment. 기존 data-table 시각 구성원 해석을 재사용하고 편집 셀만 별도 native 구조를 사용한다. 기존 family, API, catalogVersion을 제거하거나 변경하지 않는다.

실제 공개 registry, component service와 page renderer 양쪽의 선택적 runtime, ERP listing table witness, ready/empty 일치 검사, 시각 패밀리 토큰 적용을 연결한다. JS 미실행 시 편집 버튼 비활성, IME 입력 중 Enter 무시, 행별 작업 접근 가능 이름, 숨은 버튼의 실행 차단. 서버 저장 및 일괄 편집/스프레드시트 방향키/일반 열 스키마는 미지원.

단독 assembleComponents, ERP assembleDesign, JSON export replay, 실제 브라우저 편집·IME 검증 시험 추가. 신규 등록이므로 coverage manifest, handoff data, 문서, site 소스 복제 및 gallery를 공식 생성기로 재생성해야 한다. 로컬 git DNS 제한으로 전체 실행/재생성 불가. Draft PR에서 검증하며 generated drift gate를 완화하지 않는다. 기존 125개 계약/스냅숏/Studio handoff 수치의 명시적 검토 필요. Studio 상세/REST/MCP 채널 및 전체 CI, 시각 비교, 사람 리뷰는 미완료. EXP-01 체크 유지.
