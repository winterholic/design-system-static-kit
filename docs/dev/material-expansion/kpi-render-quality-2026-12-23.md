# KPI 추세선 렌더 개선 후보

기준 a90bf7d51dbe90887c3cda1d21b31f8e832d2951. 기존 실제 PNG 감사에서 확인한 열린 SVG path 내부 검은 면 결함의 일반 플랫폼 경로 수정 후보. 이전 responsive-1/2/3 및 생략 출력은 그대로 유지하고 명시 responsive-4에서만 기존 visual-study의 검증 대상 stroke/fill 규칙을 실제 .pf-spark에 적용한다. responsive-3의 이미지 구도와 quality-study-3 보존. Studio 선택 및 기존 Core enum 기반 채널을 이용한다. 실제 페이지 양 모드·4 폭에서 computed fill/stroke/width/height 및 overflow, 390/1280 비교 PNG, Blueprint 재생 테스트 추가. 사이트 소스 미러 및 번들 내 동일 코드 치환을 함께 반영했다. 로컬 빌드로 생성물을 재생성한 것은 아니므로 generated CI의 정확한 일치 확인이 필요하다. 현재 기본 렌더 전환 없음. 실제 브라우저/미감 결과 및 채널 CI 대기.
