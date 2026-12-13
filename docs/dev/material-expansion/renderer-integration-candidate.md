# EXP-14 · 미디어 및 전문 견본 렌더러 통합 후보

main e9b6e6a 기준, b1b3016(14개 파일)과 c02be20(19개 파일)의 변경 경로는 서로 겹치지 않는다. 두 후보의 실제 blob을 그대로 보존하고 부모 이력도 보존한다.

- Media preflight 49069989262: 단위 테스트/audit/docs/build/5509 generated reproducibility 성공. 실제 생성 gallery index blob f0a6b9a98b056b588a5f34c9003b718e3a3bbe65는 CI patch (artifact 16657686026)의 new blob prefix와 일치한다.
- Workspace preflight 49070320553: Core 및 실제 browser interaction 성공, 636 화면 baseline 222→candidate 0 layout errors, resolved 312(경고 포함), 신규/worsened/overflow/replay/runtime/board isolation 0. generated 5509 재현성 성공. Artifact 16657074419의 generated.patch/changed.txt는 비어 있다.
- Main에서 이미 존재하는 api-console-page-adapter, ide-workspace-adapter/model/runtime, pivot-page-adapter, workspace-layout-runtime의 누락 site source mirror 6개는 main blob 그대로 복제했다. 생성물 검사를 우회하지 않는다.

통합 SHA에는 별도의 Verify/Web/템플릿/변형/목적 감사가 필요하다. 기존 출력의 기본 버전은 바꾸지 않는다. 연구 media 240화면 증거와 renderer 실제 Core 테스트, workspace actual 636화면 증거를 혼동하지 않는다. media의 실제 platform 갤러리/벤토 출력 검증을 추가한다. 사람의 미감 승인 및 전체 도메인 완결을 주장하지 않는다.

## Integration reconciliation — 2026-12-13
Prior renderer head `38dbf30e6ebff44759468dbdf0d9e1a83be2913f` passed Verify, Web, Quality variant audit and Purpose handoff route audit (49090006235, 49090006164, 49090006217, 49090006208). Reconciled against main `3e3f87fc15dfbe5bd343d5d2fdce0711e25d4914`, which includes verified native control pack #60. Compared merge base e9b6e6a7916da86469867035cd6dd7b737370e8e: 43 renderer paths, 116 main paths, 3 overlaps (library, MCP and REST operations). Preserve workspace revision 2 routes and external study routes together. Other 39 renderer blobs preserved exactly; this progress note updated. Exact integrated-head CI required before main merge. No release/visual approval claimed.
