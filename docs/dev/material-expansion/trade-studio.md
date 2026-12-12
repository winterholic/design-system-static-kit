# EXP-07E · 상거래·금융 통합 Studio

최신 main 70be272d 위에 #32~35의 신규 소스/정적 배포/시험/문서 전량을 병합한 f9e26f94. #32는 독립 CI 성공, #33~35 및 통합 CI는 확인 필요. 공통 공개 assembleTradeWorkspace({preset,mode}|{version:1,kind,mode,input})는 도메인 식별을 강제하며 기존 봉투를 유지. 네 도메인/9개 견본, /studio/trade 및 /platform/trade, light/dark, 390/1280, 정확한 HTML/JSON/base Blueprint replay. URL은 등록 견본만 허용, 캐시 18개 한정. 기존 개별 내부 replay와 호환, 장바구니의 로컬 JSON에는 kind를 추가. 기존 Studio 링크 보존. 실제 거래/결제/배송/회계 처리는 없음. G0~G8 및 미감·외부 사례·공개 목적 재료 등록은 미완료. EXP-07 체크 유지.

## 통합 CI 수정

Web 48996808915의 Next TypeScript 오류 TS2322: heterogeneous preset 배열이 tuple이 아닌 union 배열로 추론되어 id/label/description에 snapshot 객체 타입이 전파됨. 원천 cases에 JSDoc tuple 타입을 선언해 public metadata를 문자열/도메인으로 한정. 타입 검사 우회 없음. 재검증 필요.

Verify 48997187847: ledger mobile overflow 417px at viewport 390. Grid auto minimum from nested table corrected with minmax(0,1fr), bounded entry detail and local scroll width; assert local scroll still works. Actual CI pending.
