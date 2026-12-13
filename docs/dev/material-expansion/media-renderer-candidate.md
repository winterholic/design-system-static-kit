# EXP-14 · 이미지 구도 개선 렌더러 후보

#53 merged main e9b6e6a (ff3dfaf, Verify/Web/목적/템플릿/변형 감사 5종 성공). #50 병합 ancestry, #51 중복 종료. 

Media study dba04f6 / 49051816378 / artifact 16650076008: 240화면, ratio-gallery-3 crop 0, layout error 0, 신규/worsened 0, max letterbox 22.2%. 이전 framed 61.7%, v2 44.7%. 별도 workspace study a76f37d / 49053280413: 636화면, 222→0 layout error, 신규/worsened 0. Workspace DOM 연구는 별도 runtime/contract/replay 개선 필요, 여기 포함하지 않는다.

## 명시적 responsive-3 후보

기본/1/2 변경 금지. 3만 기존 2 품질 규칙과 검증된 ratio-gallery-3 CSS를 추가한다. masonry 3/4/6의 비율/캡션 및 직접 bento media의 SVG meet는 순수 renderer에서 지정하여 JS 없는 출력에도 유지한다. 나머지 SVG/hero/decorative 및 기존 기본값 보존. Core closed enum을 Studio·REST/MCP·CLI에서 공유. 실제 페이지 렌더와 replay 검증, 새 revision 경계, source mirror를 추가했다. 연구용 템플릿 출력과 platform actual assembly는 별도 검증 분모임을 유지한다.

preflight에서 generated patch 실물을 확보한 뒤 반영, 실제 platform compiler에서 gallery/bento가 포함된 사례와 85/154 전수 및 Web/Verify 검증 후 PR 승격. 현재 후보는 main에 병합하지 않으며 미감/사람 검토 별도.
