# EXP-14 · 전문 견본 전수 출력 감사

#44/#45 main 4a40517 병합 완료. 기존 단위 테스트는 45개 light replay, 6개 dark columns 보드, 대표 보드 상호작용 및 Web 채널 검증이다. 이를 미감·전수 브라우저 검증으로 과장하지 않는다.

실제 Core 목록에서 45개 견본 × 2모드 × 3폭(1440/1024/390) =270, 6개 보드 × 2모드 × 2배치 × 2폭=48, 총 318 화면을 수집한다. JSON exact replay, base Blueprint compile, 원래 standalone, network 차단, 실제 Chromium 화면, viewport overflow, heading/controls/중복 ID, 8회 Tab focus 관측, 기존 레이아웃 probe, 보드 iframe sandbox 및 내부 문서 실측. 모든 캡처와 JSON/index.html 저장. 접근 가능한 이름 단순 휴리스틱은 전체 접근성 적합성 판정이 아니다. DOM 기반 focus 관측은 각 기능 실행 성공을 증명하지 않는다.

누락/거부/재생 불일치/런타임 실패/보드 경계 실패는 감사 실패. 기존 layout 발견과 빈 probe는 숨기지 않고 기록; 전문가 견본에 기존 kit 검사기가 적용되는 분모도 별도 확인. 40개 domain relation과 실제 측정 연결은 보존하고 task-candidate/related-only/gap을 실제 완결 페이지로 세지 않는다. 미감은 PNG 검토 이후 판정. 생산 소스 변경 없음; #53 및 이미지 연구와 독립적인 main 기반 branch push로 실행한다.
