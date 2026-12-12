# EXP-01B · ERP 기존 표 조립 경계 복구

기준 main 682c6934c123965813c4caef055c4791e9b020a2. PR #17의 후보 편집 UI 검증 완료: [Verify](https://github.com/winterholic/design-system-static-kit/actions/runs/48916061190) 및 Web, handoff, 파일럿 감사 성공. 후보는 공개 재료가 아니다.

D02 목록의 PAGE_REQUIRE는 listing의 실제 업무형 표가 metric 목적 마커로 직렬화되기 때문에 발생했다. 2.7 listing의 최상위에서 실제 등록 business table에 바인딩된 마커만 표 요구의 근거로 인정한다. 단순 metric, 없는 목적, 다른 목적, shell 배치 및 다른 페이지 제약은 유지한다. 실제 목적 렌더 및 마커 무결성 검증은 기존 compiler가 수행한다. D02 빈 상태는 required array 규칙의 충돌: business의 empty/loading/error에서만 명시적 빈 rows 배열 허용. ready/partial, 누락/null, 정렬·선택 금지는 유지한다.

두 실제 조립 route 및 byte replay를 회귀 게이트로 승격하고 잘못된 입력을 단위 테스트로 확인한다. 기존 소스의 정적 복사본 및 갤러리 번들에서 같은 변경을 적용한다. 로컬 clone/전체 빌드 불가(DNS), CI 검증 대기. 생성 파일 재생성 검증을 우회하지 않는다.

D02-tools의 listing 맥락 및 선택 범위 결속, D05의 단일 그룹 배치, 신규 편집 후보의 범용 계약·공개 등록·Studio 연동은 별도 미완료. 사람 미감 리뷰 대기. 이번 수정으로 EXP-01을 완료 처리하지 않는다.
