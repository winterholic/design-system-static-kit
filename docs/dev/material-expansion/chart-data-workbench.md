# 차트 데이터 작업대

기준 main ede81897: 기존 406 요구 중 303 verified, 29 차트 요구 모두 catalog-visible. 44 chart-preset은 개별 렌더 검증 근거가 있으나 기존 Manifest에는 no-studio-choice로 기록된다. 별도 레이아웃 Studio는 이미 24종을 지원하므로 다시 만들지 않는다.

이번 묶음은 등록 프리셋을 직접 고르는 /studio/charts, 상세 페이지에서 작업대로 이동, 48 KiB 제한·기존 rate limit·no-store POST, 실제 Core 렌더러 승인, 잘못된 요청의 이전 승인 결과 유지, 견본 JSON·HTML·CSS·토큰 다운로드, 4개 viewport를 제공한다. 기존 프리셋 상세 export 경로의 기본 출력은 변경하지 않는다. 차트 종류를 변경하려면 다른 프리셋을 선택한다. 견본 JSON은 일반 페이지 Blueprint가 아니고 페이지 슬롯 직접 배치·다크 모드는 지원한다고 주장하지 않는다.

새 단위 검사는 44개 등록 프리셋의 기본 렌더/수정/replay와 거부를 시험하고, 브라우저는 승인·거부·내보내기·폭 변경을 확인한다. 실제 전체 CI, 사람이 보는 미감, 생성 Manifest의 route/probe reconciliation은 후속 게이트로 남긴다. 기존 303 verified 수치를 수동으로 수정하지 않는다.
