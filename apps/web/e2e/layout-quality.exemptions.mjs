// 레이아웃 검사기 면제 목록. 임계값을 낮추는 대신 사유를 적은 예외만 둔다(reason 필수, 없으면 검사기가 던진다).
// 새 항목은 "고칠 수 없는 이유"를 적고, 가능하면 소유자와 해소 조건을 함께 적는다.
export const EXEMPTIONS = [
  {
    code: 'BAR_MISALIGNED_X', page: '/studio',
    reason: 'Studio는 편집 화면이라 본문이 뷰포트 전폭을 쓴다(상단 바만 1120px 컨테이너). 화면 소유는 features/studio 담당 작업이라 이 브랜치에서는 고치지 않는다. 바를 전폭으로 바꿀지는 Studio 쪽 결정.',
  },
  ...[320, 360, 390].map(width => ({
    code: 'BODY_ORPHAN', page: /\/docs\/core\/tokens-themes(?:[?#]|$)/, width,
    reason: '토큰 문서의 긴 목록에서 모바일 폭에 따라 끝줄에 짧은 단어가 남는다. 전체 문단의 줄 길이는 유지한다.',
  })),
  ...[320, 360].map(width => ({
    code: 'BODY_ORPHAN', page: /\/docs\/spacing\.html(?:[?#]|$)/, width,
    reason: '간격 문서의 긴 목록에서 모바일 폭에 따라 끝줄에 짧은 단어가 남는다. 전체 문단의 줄 길이는 유지한다.',
  })),
  {
    code: 'SMALL_TEXT', page: /\/materials\/typography/, locator: /typeRoleList|typeCorpus/,
    reason: 'Specimen 은 27개 역할을 Core 가 정한 실제 크기로 보여야 한다. label-sm·caption·overline·badge 의 크기가 11px(역할 목록·시험 문구 caption)이라 12px 규칙에 걸리지만, 크기를 키우면 역할 비교가 거짓이 된다. 각 역할 행에 px 크기를 적어 두었다.',
  },
];
