# EXP-02D · Studio 전문 작업 공간 견본

기준 main d55f3105eae7f2e2770fd03c5f0b21847728bef2. #21/22/23은 각각 독립 CI 검증 중이며 이 작업은 해당 후보의 내부 runtime을 공개 계약으로 오인하지 않는다. 기존 일반 Studio 단일 목적 전달은 그대로 둔다. /studio/workspaces 전용 경로를 일반 조립 시작점에서 접근하도록 제공하고 D04 IDE 변경 검토와 D05 API 관측의 합성 스냅샷을 기존 공개 assembleDesign으로 조합한다.

선택된 견본 1개만 실제 Core 호출하고 기존 캐시/격리 iframe/내보내기 경계를 사용한다. 라이트·다크, 390/1280 미리보기 폭, 관련 카탈로그 상세 링크, 품질 결과, HTML/CSS/Manifest/표준 Blueprint 다운로드. 잘못된 URL 또는 Core 거부 시 출력·다운로드를 제공하지 않는다. 사용자의 입력 데이터나 로컬 편집을 보관하지 않는다. #23의 파일별 연동/리사이즈/탭 내부 확장과 #22의 동적 trace 입력은 별도 검증·표준화 후 연결해야 한다. 현재는 고정 읽기 전용 합성 견본이며 완전한 IDE/API 콘솔이 아니다.

Web unit: 두 견본 양 모드의 실제 Core와 JSON Blueprint replay, URL/요청 길이. Web e2e: 진입점·실제 iframe·모드·폭·HTTP 다운로드·replay·거부 경로. Core 내부 import 없이 기존 public service만 사용한다. 로컬 Core/Chromium 실행은 DNS 제한으로 불가, CI 확인 전 병합하지 않는다. EXP-02/12 완료 체크 유지.
