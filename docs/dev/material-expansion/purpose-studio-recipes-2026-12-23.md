# 목적 재료 Studio 조립 경로

기준 main 6d4ca8ed965befccd6e6846ad5a3dab7c7cbdc2f. 이전 [실제 Core 감사 48494895548](https://github.com/winterholic/design-system-static-kit/actions/runs/48494895548), SHA 365315d8, audit job 148974635533에서 125개 중 23개 기본 자동 배치 거부 재료의 성공 대안을 직접 확인했다. 현재 manifest의 동일 23개 no-studio-choice와 대응한다. 신규 inventory-adjustment는 기본 성공이므로 이 후보에 포함하지 않는다.

23개 명시적 recipe: 기본 콘텐츠/같은 soft 15, 다른 시각 2(선택 카드 bold, dense table quiet), 등록 예시 1(form.group), 셸 예시 5. 기존 detail handoff의 실제 조립 엔진과 예시 함수를 재사용한다. 이전 성공 URL을 복사하지 않고 현재 레지스트리에서 CQ를 구성한다. 새 /studio/purpose-recipes는 선택한 한 재료만 bounded worker에서 실제 검증하고, 현재 승인된 링크만 Studio로 전달한다. 모든 조합의 호환성을 보증하거나 사용자의 입력을 자동으로 교체하지 않는다.

전체 23개 단일 슬롯·요청·HTML marker·Blueprint 재생 및 실제 Web 선택/거부 검증 추가. 기존 생성 manifest와 baseline은 기본 자동 배치 분모를 유지한다. CI/실제 미감 검토 미확정, 이 작업에서 status 승격 없음.
