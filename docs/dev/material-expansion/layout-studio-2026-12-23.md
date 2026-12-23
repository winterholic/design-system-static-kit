# EXP-12/13 · 레이아웃 작업대

기준 9a9b17737be1a1745eb5410389e014c141139996. Manifest의 18개 layout catalog-visible 및 23개 purpose-family catalog-visible의 blockedBy는 no-studio-choice이며 renderer/Blueprint/export evidence가 존재한다. 재료 자체 미구현과 Studio 통합 격차를 구분한다.

신규 /studio/layouts는 기존 24개 실제 layout registry/detail/export를 그대로 재사용한다. 선택한 레이아웃 하나만 Core로 조립하고, URL 기반 밀도·모드·폭, 허용 밀도, 슬롯 채움 JSON, sandbox iframe, 기존 상세 render/export의 정확한 파일을 제공한다. 사용자가 임의 레이아웃 슬롯을 편집하거나 완결 page pattern으로 넣는 새 계약은 아니다. 기존 6개 page-linked layout과 나머지 18개 specimen의 상태를 구분하고 Manifest status는 변경하지 않는다. 목적 패밀리 23개는 별도 실제 Studio 선택 증거/페이지 placement 대조가 필요하다.

24개 기본 견본 Core 재생, 정확한 HTTP 렌더·내보내기, 비호환/잘못된 URL 거부, 모드·폭 보존 테스트 추가. 실제 CI 및 시각 검토 전 승인 금지. 신규 재료 ID/의존성/공개 Core 계약 변경 없음.
