# 검증된 정적 페이지를 기존 프로젝트에 도입하기

정적 페이지 내보내기 결과를 기존 제품의 새 경로에 복사할 때 원본 브랜드와 애플리케이션 소스는 그대로 둔다. 이 기능은 운영 제품의 React/Vue 컴포넌트 변환이나 백엔드 연결이 아니라, 독립 HTML과 관리 파일 5개를 그대로 배치하는 도입 도구다.

## 사용 예

먼저 `npm run kit -- platform-export request.json --out ./approved-page`로 검증된 페이지를 만든다. 대상 프로젝트에 이미 있는 정적 자산 디렉터리를 선택한다. 예: `../my-app/public`.

```json
{"pages":[{"source":".","target":"public/design-preview"}]}
```

이 내용을 mapping.json으로 저장한다.

```sh
npm run --silent kit:adopt -- plan mapping.json ./approved-page ../my-app
npm run --silent kit:adopt -- apply mapping.json ./approved-page ../my-app <digest>
npm run kit -- check ../my-app/public/design-preview
```

첫 명령은 파일을 변경하지 않고 계획과 SHA-256 digest를 JSON으로 출력한다. 두 번째 명령은 그 digest와 동일한 계획인지 다시 확인하고 새 디렉터리에만 쓴다. 기존 디렉터리/파일은 수정하지 않는다. 소스가 여러 페이지의 상위 폴더라면 source를 각 페이지 디렉터리명으로 지정한다. 1–12개 매핑을 허용한다.

## 보증과 제한

- 관리 파일 5개 전부에 대해 현행 Core 재컴파일/바이트 비교를 실행한다. 계획에는 manifest 자체를 포함한 파일별 SHA-256을 기록한다.
- 모든 페이지가 사전 검증되기 전에는 쓰지 않는다. 실패 시 이번 실행에서 만든 관리 파일/디렉터리만 정리하고 결과에 cleanupComplete를 표시한다.
- 대상 상위 폴더는 이미 존재해야 하며 경로 조각은 소문자 영숫자와 내부 하이픈만 허용한다. traversal, 중복/겹침, 예약 장치 이름, 검사 대상 경로의 symlink를 거부한다.
- digest는 내용 및 매핑의 일치 확인용이며 서명이나 권한 증명이 아니다. 프로젝트/소스의 동시 수정, 악의적인 로컬 파일시스템 경합 및 강제 종료에 대한 원자성은 보장하지 않는다.
- 전체 산출물을 공개 경로에 배치하면 blueprint와 토큰 JSON도 공개될 수 있다. 비밀이나 실제 민감 데이터를 넣지 않고 공개 여부를 별도로 검토한다.
- standalone HTML로 확인하거나 격리된 iframe으로 소비한다. 실제 앱의 라우터, CSS, 폼 처리, 접근권한 또는 제품 정본은 자동 변경하지 않는다.
- 기존 제품의 디자인 토큰/브랜드를 대체하거나 품질 기준을 우회하지 않는다. 사람이 미감 및 기능을 검토해야 한다.

## 검증

`node --test tests/project-adoption.test.mjs`는 dry run, 정확한 복사 및 재검증, 기존 파일 보존, 다중 페이지 사전 거부, stale digest, 경로/symlink 거부, CLI 왕복을 검사한다. 전체 저장소 CI 검증 전에는 검증 완료로 기록하지 않는다.
