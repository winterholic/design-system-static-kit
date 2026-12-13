# 외부 프로젝트 출처 후보 · 조사 및 권리 큐

작성 2026-12-13. 이 목록은 조사 seed이며 승인된 vendor manifest가 아니다. 공개 README/LICENSE의 예비 관측과 아직 확인하지 않은 가설을 분리한다. 직접 코드/자산 복제는 아직 0건. 개별 upstream SHA/경로 및 의존성 검증은 EXT-00/01에서 실행. 어떤 프로젝트도 루트 라이선스 표기만으로 도입 승인하지 않는다.

## 1. 사용자 지정 및 1차 핵심 출처

| Source ID | 공식 저장소 / 근거 | 예비 권리·판정 | 조사할 재료/주의 |
|---|---|---|---|
| ui-sdk | [vercel-labs/ui](https://github.com/vercel-labs/ui), [LICENSE](https://github.com/vercel-labs/ui/blob/main/LICENSE), [공식 사이트](https://ui-sdk.dev/) | Apache-2.0 관측, 계약 확장 후 검토 | behavior inventory, keyboard/focus/popup/selection/resize/drag/typeahead; agent 권한 제외 |
| libraries-dev | [Libraries.dev](https://github.com/Jakubantalik/Libraries.dev), [LICENSE](https://github.com/Jakubantalik/Libraries.dev/blob/main/LICENSE), [별도 모델 라이선스](https://github.com/Jakubantalik/Libraries.dev/blob/main/LICENSE-MODEL.md) | MIT 일반 라이브러리 범위 후보; 모델/키트/유료 자료 차단 | beam/orbs/gooey/voice visualization/liquid metal 등 실제 public paths 조사. MagnetKit/VoicePositionKit/Mood kit 및 모델 파일 제외 |
| paper-shaders | [paper-design/shaders](https://github.com/paper-design/shaders), [README](https://github.com/paper-design/shaders/blob/main/README.md) | Apache-2.0 및 LICENSE/NOTICE 보존 요구 관측, 계약 확장 후 검토 | Vanilla JS 고정 셰이더, GPU/Canvas, WebGL fallback; Paper 유료 서비스/에디터 자산 제외 |
| fancy | [danielpetho/fancy](https://github.com/danielpetho/fancy), [LICENSE](https://github.com/danielpetho/fancy/blob/main/LICENSE) | MIT 관측, 경로별 확인 대기 | typography, pointer/scroll, creative motion; demo 사진/폰트 및 종속 패키지 확인 |
| motion-primitives | [ibelick/motion-primitives](https://github.com/ibelick/motion-primitives), [LICENCE](https://github.com/ibelick/motion-primitives/blob/main/LICENCE.md) | MIT 관측, 경로별 확인 대기 | text/number/transition/dialog, motion dependency와 사용량 확인 |
| react-bits | [DavidHDev/react-bits](https://github.com/DavidHDev/react-bits), [LICENSE](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) | MIT+Commons Clause 관측, 직접 편입 차단 | 원문·포팅·파생물 금지, 일반적 개념의 독립 구현 또는 별도 허가만 |
| magic-ui | [magicuidesign/magicui](https://github.com/magicuidesign/magicui) | MIT로 알려짐, 정확한 SHA/파일 확인 대기 | 공개 registry, hero/animation/background; premium/외부 자산 제외 |
| kesai | [kesai.dev](https://kesai.dev/) | reference-only, 라이선스·코드 미확인 | 비교 UX 관찰; 사이트 코드/스크린샷 수입 아님 |
| 21st | [21st.dev](https://21st.dev/community/libraries) | discovery-only; 각 게시물 개별 권리 | 소스 탐색; 플랫폼 공개가 재배포 권한이 아님 |

## 2. 확장 조사 seed (아직 권리·존재하는 기능 범위 미검증)

다음 49개 프로젝트/제품 후보를 위 9개와 함께 출발점으로 사용한다. 원본 공식 저장소·정확한 버전·LICENSE/NOTICE·종속 자산을 확인하여 각 sourceId별로 분리 기록한다. 프리미엄, 혼합, 재배포 제한, 유료 제품은 별개 판정. 후보 이름을 기능 구현 증거로 해석하지 않는다.

| 분류 | 조사 후보 |
|---|---|
| 행동·접근성·상태 | [Zag.js](https://zagjs.com/), [Ark UI](https://ark-ui.com/), [Radix Primitives](https://www.radix-ui.com/primitives), [Base UI](https://base-ui.com/), [React Aria](https://react-spectrum.adobe.com/react-aria/), [Floating UI](https://floating-ui.com/), [Ariakit](https://ariakit.org/), [Headless UI](https://headlessui.com/), [XState](https://stately.ai/docs), [dnd kit](https://dndkit.com/), [SortableJS](https://sortablejs.github.io/Sortable/), [Interact.js](https://interactjs.io/) |
| 실무형 컴포넌트 | [shadcn/ui](https://ui.shadcn.com/), [Kibo UI](https://www.kibo-ui.com/), [Origin UI](https://originui.com/), [Cult UI](https://cultui.com/), [Park UI](https://park-ui.com/), [Mantine](https://mantine.dev/), [Chakra UI](https://chakra-ui.com/), [Shoelace](https://shoelace.style/), [Web Awesome](https://webawesome.com/), [Vaul](https://github.com/emilkowalski/vaul), [cmdk](https://cmdk.paco.me/), [Embla Carousel](https://www.embla-carousel.com/) |
| 창작·모션·효과 | [Animate UI](https://animate-ui.com/), [Skiper UI](https://www.skiper-ui.com/), [Rare UI](https://www.rareui.com/), [Aceternity UI](https://ui.aceternity.com/), [Motion](https://motion.dev/), [Anime.js](https://animejs.com/), [Lottie-web](https://github.com/airbnb/lottie-web), [Theatre.js](https://www.theatrejs.com/), [tsParticles](https://particles.js.org/), [Vanta.js](https://www.vantajs.com/), [Three.js](https://threejs.org/), [PixiJS](https://pixijs.com/) |
| 데이터·작업 공간 | [D3](https://d3js.org/), [Apache ECharts](https://echarts.apache.org/), [Vega](https://vega.github.io/vega/), [Observable Plot](https://observablehq.com/plot/), [Chart.js](https://www.chartjs.org/), [uPlot](https://github.com/leeoniya/uPlot), [TanStack Table](https://tanstack.com/table/), [TanStack Virtual](https://tanstack.com/virtual/), [React Flow](https://reactflow.dev/), [Cytoscape.js](https://js.cytoscape.org/), [ELK](https://eclipse.dev/elk/), [GridStack](https://gridstackjs.com/), [CodeMirror](https://codemirror.net/) |

## 3. 조사 확장 방법

위 seed의 공식 registry/package exports/docs/monorepo 하위 재료를 조회하고, GitHub topics(animations, headless-ui, shaders, design-system, data-visualization, web-components, canvas, accessibility), 공식 생태계 및 공개 라이브러리 디렉터리에서 후보 프로젝트를 추가해 100개 이상 조사한다. 동일 upstream fork/프레임워크 포팅은 별도 독립 소스로 중복 집계하지 않는다. 프로젝트당 공개 목록 전체를 inventory하되 license 불명 파일은 링크/사실만 남긴다. 원본 registry의 명칭·기능 분류 및 경로를 기록하되 무단으로 demo 콘텐츠·스크린샷·카피·코드를 미러링하지 않는다.

| 우선순위 | 소스 선정 기준 |
|---|---|
| 1 | 라이선스 적합 및 Core/Vanilla 직접 호환, 기존 표현 범위를 실제 확장 |
| 2 | permissive framework 코드로 최소 포팅 가능, 접근성·fallback 확보 |
| 3 | 제한적 기능은 표준 기반 독립 구현; 권리/의존성 모호하면 보류 |
| 제외 | 유료/비공개 자산, 금지된 라이브러리 재배포, 원격 실행, 미확인 경로, 불필요한 거대 의존성 |

## 4. 확정 ledger 입력 예시 (가상, 실제 승인 아님)

각 조사 건에 sourceId, upstreamUrl, immutableCommit, license evidence path/hash, LICENSE/NOTICE/헤더, 실제 가져올 경로 및 파일 해시, 포함/제외 자산, dependency/version/integrity/SPDX/권리, acquisitionMode, 결정 이유, 제한, 검토자/날짜, 갱신 정책을 기록한다. 각 후보에 기존 ID 대조·고유 원형·실제 demo 링크·도입 상태·제외 사유를 기록한다. source 승인과 재료 승인을 별도로 관리한다. 누락은 rights-pending이며 공개되지 않는다.

공식 README/LICENSE 관측 날짜: 2026-12-13. 위 링크는 mutable 문서이므로 immutable 증거는 후속 수집이 필요하다. 현재 원문을 코드에 포함시키지 않았으며 법률 검토·파일별 승인·100개 조사 완료를 주장하지 않는다.
