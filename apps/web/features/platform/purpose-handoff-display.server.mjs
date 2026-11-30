import {PLATFORM_CONTRACT_VERSION, CONTRACT_VERSION, validateBlueprint} from '@winterholic/design-system-static-kit/service';
import {canonicalJson} from '../studio/compiler.ts';
import {evaluatePurposeStudioHandoff, readCQ, requestFor} from './purpose-handoff.mjs';
import {computeFamilySignature} from './purpose-handoff-signature.server.mjs';

const engineVersion = [PLATFORM_CONTRACT_VERSION, CONTRACT_VERSION].join('/');
const {catalogVersion} = validateBlueprint({});

let baselineModule = null;
try {
  baselineModule = await import('./purpose-handoff-data.mjs');
} catch {
  baselineModule = null;
}

/**
 * RSC 렌더링용 고속 동기 기준선 캐시 확인.
 * Core 조립 fallback을 실행하지 않고, 서명·버전·기본 선택이 일치할 때만 캐시된 결과를 즉시 반환한다.
 *
 * @param {{
 *   family: import('./types').PurposeFamily,
 *   cq?: import('./purpose-handoff.mjs').CQ,
 *   registry: import('./purpose-handoff.mjs').CQRegistry,
 * }} input
 * @returns {{
 *   hit: true,
 *   allowed: boolean,
 *   handoff: {pagePurpose: {id: string, label: string, context?: string}, href: string} | null,
 *   handoffReason: string | null,
 * } | {hit: false}}
 */
export function getCachedPurposeStudioHandoffBaseline({family, cq, registry}) {
  const defaultCq = readCQ({}, family, registry);
  const currentCq = cq ?? defaultCq;
  const cached = baselineModule?.HANDOFF_BASELINE?.[family.id];

  if (cached
    && baselineModule.HANDOFF_BASELINE_VERSION === engineVersion
    && baselineModule.HANDOFF_CATALOG_VERSION === catalogVersion
    && cached.materialVersion === (family.supportedVersions?.materialVersion ?? family.version ?? '1.0.0')
    && cached.signature === computeFamilySignature(family)
    && (currentCq === defaultCq
      || canonicalJson(requestFor(family, currentCq)) === canonicalJson(requestFor(family, defaultCq)))) {
    return {
      hit: true,
      allowed: cached.allowed,
      handoff: cached.allowed ? {pagePurpose: cached.pagePurpose, href: cached.href} : null,
      handoffReason: cached.handoffReason,
    };
  }
  return {hit: false};
}

/**
 * 기본 상세 페이지 표시용 Studio 전달 판정.
 * 빌드 서명, 카탈로그·플랫폼·코어 버전, 기본 선택이 모두 맞을 때만 캐시를 재사용하고,
 * 불일치나 사용자 변형 시에는 실제 Core fallback으로 간다.
 *
 * @param {{
 *   family: import('./types').PurposeFamily,
 *   cq?: import('./purpose-handoff.mjs').CQ,
 *   service: import('./purpose-handoff.mjs').HandoffService,
 *   registry: import('./purpose-handoff.mjs').CQRegistry,
 * }} input
 * @returns {{
 *   allowed: boolean,
 *   handoff: {pagePurpose: {id: string, label: string, context?: string}, href: string} | null,
 *   handoffReason: string | null,
 * }}
 */
export function resolvePurposeStudioHandoffDisplay({family, cq, service, registry}) {
  const baseline = getCachedPurposeStudioHandoffBaseline({family, cq, registry});
  if (baseline.hit) {
    return {
      allowed: baseline.allowed,
      handoff: baseline.handoff,
      handoffReason: baseline.handoffReason,
    };
  }

  // Fallback: 실제 Core evaluator 실행
  const defaultCq = readCQ({}, family, registry);
  const currentCq = cq ?? defaultCq;
  const evaluated = evaluatePurposeStudioHandoff({family, cq: currentCq, service, registry});
  return {
    allowed: evaluated.allowed,
    handoff: evaluated.handoff ? {
      pagePurpose: {
        id: evaluated.handoff.pagePurpose.id,
        label: evaluated.handoff.pagePurpose.label,
        context: evaluated.handoff.pagePurpose.context,
      },
      href: evaluated.handoff.href,
    } : null,
    handoffReason: evaluated.handoffReason,
  };
}

/** Let the current RSC shell flush before the first on-demand Core page evaluation. */
export async function resolvePurposeStudioHandoffDisplayAfterYield(input) {
  await new Promise(resolve => setImmediate(resolve));
  return resolvePurposeStudioHandoffDisplay(input);
}

/**
 * Route handler implementation for purpose handoff availability.
 *
 * @param {Request} request
 * @param {{group: string, name: string}} params
 * @param {{
 *   platformReady?: () => boolean,
 *   purposeFamilies?: () => {ok: boolean, value?: {items: any[], visuals: any[]}},
 *   materials?: (kind: string) => any[],
 *   service: import('./purpose-handoff.mjs').HandoffService,
 *   registry?: import('./purpose-handoff.mjs').CQRegistry,
 * }} context
 */
export function handlePurposeAvailabilityRequest(request, {group, name}, context) {
  if (context.platformReady && !context.platformReady()) {
    return new Response('플랫폼 준비가 되지 않았습니다.', {status: 503});
  }

  let registry = context.registry;
  if (!registry) {
    const list = context.purposeFamilies ? context.purposeFamilies() : null;
    if (!list || !list.ok) {
      return new Response('목적 패밀리 목록을 읽지 못했습니다.', {status: 500});
    }
    const palettes = context.materials ? context.materials('palette') : [];
    const sets = context.materials ? context.materials('subtoken-set') : [];
    const types = context.materials ? context.materials('type-system') : [];
    registry = {
      families: list.value.items,
      visuals: list.value.visuals.map(v => `family:${v.id}`),
      palettes: palettes.map(m => m.id),
      sets: sets.map(m => m.id),
      types: types.map(m => m.id),
    };
  }

  const fam = registry.families.find(f => f.id === `purpose:${group}.${name}`);
  if (!fam) {
    return new Response('알 수 없는 목적 패밀리입니다.', {status: 404});
  }

  const url = new URL(request.url);
  const searchParams = url.searchParams;

  let search = {};
  const rawSelection = searchParams.get('selection');
  if (rawSelection) {
    if (rawSelection.length > 4096) {
      return new Response('선택 값이 너무 큽니다.', {status: 400});
    }
    try {
      const parsed = JSON.parse(rawSelection);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        search = parsed;
      }
    } catch {
      return new Response('선택 형식이 올바르지 않습니다.', {status: 400});
    }
  } else {
    for (const key of searchParams.keys()) {
      const all = searchParams.getAll(key);
      search[key] = all.length > 1 ? all : all[0];
    }
  }

  const cq = readCQ(search, fam, registry);

  const result = resolvePurposeStudioHandoffDisplay({
    family: fam,
    cq,
    service: context.service,
    registry,
  });

  return Response.json(result, {
    headers: {
      'cache-control': 'private, no-store',
    },
  });
}
