import {assembleBlueprint, compileBlueprint, getMaterial} from '@winterholic/design-system-static-kit/service';

// Legacy Cluster is a wrapping primitive, not a first-class component or a page
// pattern. Select a registered pattern with an explicit toolbar component.
export const CLUSTER_PRIMITIVE_ID = 'layout-primitive:cluster';
export const CLUSTER_PATTERN = 'pattern:erp-workspace';
export const CLUSTER_KIND = Object.freeze(['actions', 'tags']);
export const CLUSTER_MODE = Object.freeze(['light', 'dark']);
export const CLUSTER_ACTION_LABELS = Object.freeze(['월별 정산 기록 확인', '프로젝트 거래 내역', '신규 사용자 등록하기']);
export const CLUSTER_TAG_LABELS = Object.freeze(['신규 요청', '진행 중', '정산 검토 완료', '보류 목록', '완료 기록', '외부 파트너', '월별 정산 대기']);

/** Selection is bounded; there is no arbitrary CSS, HTML, or pattern input.
 * @param {URLSearchParams} query
 */
export function clusterPrimitiveSelection(query) {
  if ([...query.keys()].some(key => !['kind','mode'].includes(key))) return null;
  if (query.getAll('kind').length > 1 || query.getAll('mode').length > 1) return null;
  const kind = query.get('kind') ?? 'actions', mode = query.get('mode') ?? 'light';
  return CLUSTER_KIND.includes(kind) && CLUSTER_MODE.includes(mode) ? {kind, mode} : null;
}

/** @param {{kind:string, mode:string}} selection */
export function clusterPrimitiveHref({kind, mode}) {
  return '/studio/layout-primitives?' + new URLSearchParams({kind, mode}).toString();
}

/** @param {{kind:string, mode:string}} selection */
export function clusterPrimitiveRequest({kind, mode}) {
  if (!CLUSTER_KIND.includes(kind) || !CLUSTER_MODE.includes(mode)) return null;
  const node = kind === 'actions'
    ? {type: 'actions', align: 'start', items: CLUSTER_ACTION_LABELS.map((label, i) => ({label, href: '#main', variant: i === 0 ? 'primary' : 'secondary'}))}
    : {type: 'tags', title: '프로젝트 상태', variant: 'chips', items: [...CLUSTER_TAG_LABELS]};
  return {profile: 'erp', intent: {pattern: CLUSTER_PATTERN, shell: 'stacked', mode}, content: {slots: {toolbar: [node]}}};
}

const fail = reason => ({ok: /** @type {const} */ (false), reason});

/** Compile the exact selected legacy pattern through the public Core service.
 * @param {{kind?:string, mode?:string}} [selection]
 */
export function renderClusterPrimitive({kind = 'actions', mode = 'light'} = {}) {
  const request = clusterPrimitiveRequest({kind, mode});
  if (!request) return fail('Unsupported Cluster selection');
  const material = getMaterial({id: CLUSTER_PRIMITIVE_ID});
  if (!material.ok || material.value.kind !== 'layout-primitive') return fail('Registered Cluster primitive not found');
  const assembled = assembleBlueprint(request);
  if (!assembled.ok) return fail(assembled.errors[0]?.message ?? 'Selected pattern refused by Core');
  const {blueprint, materials} = assembled.value;
  if (materials.pattern !== CLUSTER_PATTERN || blueprint.mode !== mode) return fail('Core did not retain selected pattern or mode');
  const compiled = compileBlueprint(blueprint, {include: ['html', 'css', 'files']});
  if (!compiled.ok) return fail(compiled.errors[0]?.message ?? 'Selected pattern failed compilation');
  const {html, css, sizes, files} = compiled.value;
  if (!html || !css || !files || files['index.html'] !== html || files['tokens.css'] !== css) return fail('Incomplete exact compiled files');
  return {ok: /** @type {const} */ (true), kind, mode, request, blueprint, materials, html, css, sizes, files};
}
