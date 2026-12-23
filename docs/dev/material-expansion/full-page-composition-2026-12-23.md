# 복합 페이지 조립 작업대

기준 a90bf7d51dbe90887c3cda1d21b31f8e832d2951. /studio/page-compose는 이미 검증된 API/IDE 및 도메인 10개 페이지 견본에서 시작하여 실제 full-page assembleDesign의 content/components를 수정한다. 독립 layout specimen 편집과 다른 계약이다. 기존 REST /api/v1/assemble의 Core 품질 검사와 호출 한도를 그대로 사용하고 신규 공개 API·임의 CSS·사용자 내용 URL 저장 없음. 한 후보, 96KiB 클라이언트 요청·12개 명시 목적 재료 한도; API 자체의 기존 전송 한도 유지. 페이지 목적/패턴/도메인은 현재 견본에 고정. 등록된 singlePlacementCandidates에서 슬롯 시험 옵션을 제공하고, 승인된 호환성으로 과장하지 않는다. 실패/미적용 상태의 export 차단, 마지막 성공 standalone 미리보기와 실제 Blueprint/manifest/request 다운로드. 새 견본은 기존 변경을 초기화한다고 안내.

10개 기준 페이지 정확한 Blueprint 재생, 기존 콘텐츠를 유지하는 실제 복합 조립 및 오류 거부, 브라우저 편집/실패 상태 시험 추가. 실제 CI 및 미감 품질 미확정. #135와 #137의 슬롯 작업 중복은 독립 통합 대상이며 이 PR에서 둘 다 병합하지 않는다.
