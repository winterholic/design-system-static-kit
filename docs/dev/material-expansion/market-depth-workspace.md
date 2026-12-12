# EXP-07C · 호가·체결·지정가 금액 견본

기준 main 9fabc78549e6108c12d429a0038dde25dea52549. D15 투자 거래 견본. 기존 financial-asset 카드 및 analytic table은 그대로 유지, 이 후보는 매수/매도 가격 레벨·잔량·누적·스프레드·체결 방향 및 주문 입력 관계를 표현한다. 합성 KRW 정수, 호가 단위 고정, 가격·수량 상한, 중복/순서/교차·잠긴 호가 거절(연속 거래 snapshot 한정, 경매 미지원). 제공된 시각 HH:mm:ss 동일 일자 기록만 사용, 날짜·시간대·실시간성 추정 없음. 지연/미수집/한쪽 호가/방향 미수집을 0이나 가짜 체결로 대체하지 않는다. 실제 주문·잔고·추천·시장 연결·수수료·체결 예측 없음.

호가 table/누적 잔량 배경, 키보드로 가격 선택 및 지정가 명목 금액 계산, 체결 table, 좁은 폭 로컬 스크롤. 원본 고정, Core inspector 기반 Blueprint 및 내부 snapshot replay, canonical runtime 및 site 사본. 순수 모델 smoke 수행, 전체 CI/실제 시각 검토 대기. 신규 공개 목적 ID/Studio 연결 없음. 다음 D16 원장/대사 후 공통 Studio 통합. EXP-07 체크 유지.
