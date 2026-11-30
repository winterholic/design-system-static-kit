export type Purpose =
  | {readonly id: 'saas-landing'; readonly label: 'SaaS 랜딩'; readonly context: 'landing'; readonly blurb: string}
  | {readonly id: 'work-dashboard'; readonly label: '업무 대시보드'; readonly context: 'dashboard'; readonly blurb: string}
  | {readonly id: 'editorial-docs'; readonly label: '에디토리얼·문서'; readonly context: 'docs'; readonly blurb: string}
  | {readonly id: 'commerce'; readonly label: '커머스'; readonly context: 'commerce'; readonly blurb: string};

export function shortId(id: string | null | undefined): string;
export const PURPOSES: readonly [
  Extract<Purpose, {id: 'saas-landing'}>,
  Extract<Purpose, {id: 'work-dashboard'}>,
  Extract<Purpose, {id: 'editorial-docs'}>,
  Extract<Purpose, {id: 'commerce'}>,
];
export type PurposeId = Purpose['id'];
export function purposeOf(id: string | null | undefined): Purpose | null;

export const MODE_LABEL: {readonly light: '라이트'; readonly dark: '다크'};
export type Mode = keyof typeof MODE_LABEL;
export function readMode(value: string | string[] | undefined): Mode;
export function first(value: string | string[] | undefined): string | null;

export const SEED_ROLES: readonly [
  readonly ['brand', '브랜드'], readonly ['accent', '보조'], readonly ['neutral', '중립'],
  readonly ['success', '성공'], readonly ['warning', '경고'], readonly ['danger', '위험'], readonly ['info', '정보'],
];
