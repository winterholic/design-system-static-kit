# PERFORMANCE-AFTER 후보 — 2026-12-01

상태: 격리 진단 후보. main·제품·Vercel 설정은 변경하지 않았다. 모든 브라우저 계측은 GitHub Actions Ubuntu에서 Playwright Chromium으로 실행했다.

## 식별과 재현

- 성공한 Actions run [46530205427](https://github.com/winterholic/design-system-static-kit/actions/runs/46530205427), workflow 커밋 `f10fb6f3be7720359252279c7cf1c37d0327114d`, Node 22.23.5.
- 비교 대상 baseline SHA `343c1a795c120cc8ce21c460e8b61646e0815b0a`, Linux 빌드 ID `j1_mpM68xkZ7sG2xdLeR1`.
- 현재 코드 SHA `88c06fd7ce760b6d343c5a22ae0edf808badb3f3`, Linux 빌드 ID `be56bfee7f78e03a5b182ed4adf919ae`.
- Vercel alias `/api/version` 측정 전·후 모두 SHA `88c06fd7ce760b6d343c5a22ae0edf808badb3f3`, Build ID `3c7eea1e2b512fc95777116adbc95ad7`였다. run 동안 alias가 바뀌지 않았다.
- baseline 원본 `PERFORMANCE-BASELINE.json`에는 commit/Build ID가 없어 저장 당시 표본의 SHA 귀속은 확인할 수 없다. Linux baseline 재측정은 SHA와 Build ID를 기록했다.
- 기준선과 현재 결과는 8개 페이지 × 390/1280 폭 × 3회다. `PERFORMANCE-AFTER.candidate.json`의 16행은 각 페이지·폭의 run 중앙값이며, 아래 p50은 16행 중앙값(짝수는 가운데 두 값 평균)이다. 원시 회차는 동봉 raw JSON에 있다.

## 지표 비교

| 표본 | SHA / Build ID | p50 LCP | p50 INP 관측값 | max CLS | p50 요청 수 | p50 전송량 | 최대 활성 iframe | Core 호출 p50 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 저장 baseline local (11/28) | 미보존 | 38 ms | 154 ms | 0 | 37 | 1,040,008 B | 6 | 0 |
| 저장 baseline Vercel (11/28) | 미보존 | 104 ms | 160 ms | 0 | 37 | 1,052,493 B | 6 | 미계측 |
| baseline 재측정 Linux | `343c1a795` / `j1_mpM68x` | 110 ms | 131 ms | 0 | 37 | 965,265 B | 6 | 0 |
| 현재 Linux 운영 빌드 | `88c06fd7c` / `be56bfee` | 156 ms | 68 ms | **0.138** | 27 | 240,537 B | 1 | 0 |
| 현재 Vercel alias | `88c06fd7c` / `3c7eea1e` | 372 ms | 52 ms | **0.138** | 27 | 237,656 B | 1 | 미계측 |

현재 Linux 빌드의 p50 전송량은 같은 Linux runner에서 다시 잰 baseline보다 75.1% 낮다. 저장된 local·Vercel 과거 표본과 새 Linux 표본은 환경을 구분해 비교했다. INP 열은 각 행의 Event Timing 근사치이며, 실제 사용자 체감 지연을 뜻하지 않는다.

모든 48회 초기 요청은 현재 Linux와 Vercel에서 HTTP 200이었다. 16개 행 중 `/components` 데스크톱 1280px CLS가 두 표본 모두 0.138로 기존 `<=0.1` 예산을 넘었다. 나머지 15행은 예산 이내다. 현재 Linux의 Core 초기/상호작용/스크롤 후 카운터는 0이며, Vercel 서버 측 Core 카운터는 해당 endpoint에서 제공되지 않는다.

## 상호작용 측정 범위

| 시나리오 | 측정 결과 | 범위 한계 |
|---|---|---|
| 첫 카탈로그 요청 | 8 route × 2폭 × 3회. 상태, LCP·CLS·INP 근사값, 요청/전송량, iframe/Core 횟수 기록 | 저장 baseline 원본은 HTTP 상태 미기록 |
| 동일 페이지 재방문 | 미측정 | 매 run 새 BrowserContext이며 같은 페이지 재방문 지연을 기록하지 않음 |
| 탭/컨트롤 전환 | 현재 Linux와 Vercel 각각 42/48 generic 클릭 성공. 성공 run의 지연값을 보존 | 빠른 반복 토글은 아님. `materials` 양 폭에서 클릭 가능한 대상이 없어 각각 6회 실패. 실패는 raw에 보존 |
| 검색 | 미측정 | 검색 동작·결과·지연을 계측하지 않음. 기존 E2E는 같은 페이지·반복 조건이 아니어서 수치 재사용 안 함 |
| 반복 스크롤 | 중간 왕복 및 전체 하강/상승 sweep 계측 | 실험실 브라우저 표본이며 RUM 아님 |
| 상세 이동 | `/components/card` 초기 요청과 해당 페이지 generic 클릭 계측 | 서로 다른 상세 사이를 연속 탐색하는 흐름은 미측정 |
| 팔레트/Studio 연속 편집 | 현재 Linux에서 mobile·desktop 각 3회, 매회 팔레트 10회 편집. 10회 compile 억제, edit→preview 중앙값 381/405 ms, cache revisit preview 366/365 ms, 6/6 cache hit | 일반 팔레트 목록의 급속 전환은 미측정. Vercel에는 Studio probe hook이 없어 내부 편집 수치는 비교 불가 |
| 타이포 비교 | 미측정 | Typography 초기 로드만 포함, 비교 조작은 없음 |

## 재현 자료와 후속

- `evidence/performance-after-2026-12-01/`에 기준선 원본, 두 raw 결과, 빌드/버전 identity와 서버 로그, run manifest 및 GitHub artifact 사본을 보존했다.
- 성공 Actions artifact ID `15431153619`; GitHub 업로드 ZIP SHA-256 `0b8a4cc055f73fe654a5182a0c4f1ff808a236a9e2810a1568fd87fc4fb6ca14`. ZIP 무결성 검사를 통과했다. artifact 안의 비교 증거 ZIP SHA-256은 `6ff588fb79609457e1c4cce7c3313787b666efc69b97f10e208df645ff2283bd`다.
- 앞선 run 46523660827은 CI `GITHUB_SHA`가 측정 빌드에 주입되어 identity 검사에서 중단했다. run 46525096558은 계측은 성공했으나 baseline 구형 `viewportId` schema로 조립이 중단됐다. 이 run에서 두 문제를 바로잡은 진단 workflow가 전체 성공했고, 이번 후보는 성공 run artifact에서 생성했다.
- 최종 main SHA가 기준 `88c06fd7`와 달라지면 영향받는 페이지·환경을 같은 Linux 8×2×3 조건으로 다시 측정한다. 별도 상호작용 보강은 same-page revisit, rapid tabs, search, multi-detail 이동, 일반 Palette 전환, typography 비교다. 현행 결과의 CLS 초과도 후속 수정 후 재측정한다.

## 2026-12-01 사용자 조작 후속 측정

기존 상호작용 표의 미측정 범위를 여섯 개 시나리오로 보강했다. 상세한 측정 조건·성공 수·지연·baseline 미지원 근거는 [PERFORMANCE-INTERACTION-FOLLOWUP.md](PERFORMANCE-INTERACTION-FOLLOWUP.md)에 기록했다.

- 동일 페이지 재방문과 여러 컴포넌트 상세 이동은 baseline·현재 Linux·Vercel에서 각 390/1280px × 3회 모두 성공했다. 재방문은 같은 BrowserContext의 첫 방문과 짝지었다.
- 빠른 탭 전환, 검색, 연속 팔레트 선택, 타이포 비교는 현재 Linux와 Vercel에서 각 6/6 성공했다. 기존 baseline raw의 네 unsupported 결과 중 검색과 빠른 탭은 당시 현행 selector에 대응하는 컨트롤을 찾지 못했다. 팔레트와 타이포는 [46544888575 legacy-only run](https://github.com/winterholic/design-system-static-kit/actions/runs/46544888575)에서 별도 조작을 확인했다. baseline `/materials/palettes`는 9개 카드의 목록→상세 이동과 6개 세트 비교를 지원했고, `/materials/typography`는 샘플·시스템 선택 및 비교 결과를 렌더했다. 기존 selector 기반 unsupported 분류는 UI 기능 부재의 증거가 아니다. 두 레거시 조작은 현행의 연속 팔레트 선택·scenario 변경과 정의가 달라 직접 수치 비교하지 않는다. 세부 raw와 분리 수치는 [PERFORMANCE-INTERACTION-FOLLOWUP.md](PERFORMANCE-INTERACTION-FOLLOWUP.md)에 갱신했다.
- final Actions run `46540668151`의 current Linux/Vercel 72개 조작은 모두 성공했고 실패는 0건이다. calibration run들의 셀렉터/대기 오류는 별도 ZIP으로 보존하고 최종 수치에 섞지 않았다.
- 원시 JSON·요약·Build ID·Vercel before/after·로그 및 GitHub artifact 다운로드본: `evidence/performance-interaction-followup/final-run-46540668151/`.
- 이 후속 실행은 초기 로드·반복 스크롤·Studio 연속 편집을 다시 측정하지 않았다. 이 세 범위와 CLS 후속은 기존 표 및 다음 측정 대상으로 유지한다.
