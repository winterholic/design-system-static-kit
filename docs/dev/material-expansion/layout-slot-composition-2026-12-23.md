# 레이아웃 슬롯 조립

기준 main a90bf7d51dbe90887c3cda1d21b31f8e832d2951. 기존 layout specimen Core fills 계약을 사용하며 범용 page Blueprint와 구분한다. 독립 /studio/layout-compose, 실제 슬롯별 추가/삭제/교체/순서 변경, 밀도/모드 및 JSON 콘텐츠/변형/속성 편집, 명시적 재조립 및 동일 견본 파일 재생. 슬롯 후보는 선언된 group/purpose로 필터링하되 Core 판정 전 호환으로 표시하지 않는다. 등록되지 않은 값, 개수/관계 위반은 Core 거부. 편집 중/실패 시 마지막 승인 미리보기만 남기고 새 내보내기 차단. sandbox, 48KiB/48 fills, 기존 rate limit, private no-store, 임의 CSS 입력 없음. 레이아웃 변경은 기본 견본 새로 열기(미저장 변경 보존 없음, 안내 표시). 새 공개 Core 계약 및 generated manifest 승격 없음. CI 미확정.
