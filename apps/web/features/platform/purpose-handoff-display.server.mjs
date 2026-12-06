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

/** The preview width is presentation state, not a Core assembly input. */
function withPreviewDevice(href, device) {
  if (device !== 390) return href;
  const url = new URL(href, 'http://localhost');
  url.searchParams.set('device', '390');
  return `${url.pathname}${url.search}`;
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

  if (!currentCq.placement && cached
    && baselineModule.HANDOFF_BASELINE_VERSION === engineVersion
    && baselineModule.HANDOFF_CATALOG_VERSION === catalogVersion
    && cached.materialVersion === (family.supportedVersions?.materialVersion ?? family.version ?? '1.0.0')
    && cached.signature === computeFamilySignature(family)
    && (currentCq === defaultCq
      || canonicalJson(requestFor(family, currentCq)) === canonicalJson(requestFor(family, defaultCq)))) {
    return {
      hit: true,
      allowed: cached.allowed,
      handoff: cached.allowed ? {pagePurpose: cached.pagePurpose, href: withPreviewDevice(cached.href, currentCq.device)} : null,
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

/**
 * Availability 요청은 RSC 서버와 같은 Node 이벤트 루프를 공유하므로 Core fallback은 별도 경계에 맡긴다.
 * 기본 서명 일치 응답은 기존 동기 경로 그대로 반환한다.
 */
export async function resolvePurposeStudioHandoffDisplayAsync({family, cq, registry}) {
  const baseline = getCachedPurposeStudioHandoffBaseline({family, cq, registry});
  if (baseline.hit) {
    return {
      allowed: baseline.allowed,
      handoff: baseline.handoff,
      handoffReason: baseline.handoffReason,
    };
  }

  const {evaluatePurposeHandoffInWorker} = await import('./purpose-handoff-worker-client.mjs');
  const evaluated = await evaluatePurposeHandoffInWorker({family, cq: cq ?? readCQ({}, family, registry), registry});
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
function readPurposeAvailabilityInput(request, {group, name}, context) {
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

  const search = {};
  for (const key of searchParams.keys()) {
    const all = searchParams.getAll(key);
    search[key] = all.length > 1 ? all : all[0];
  }

  const cq = readCQ(search, fam, registry);

  return {family: fam, cq, service: context.service, registry};
}

export function handlePurposeAvailabilityRequest(request, params, context) {
  const input = readPurposeAvailabilityInput(request, params, context);
  if (input instanceof Response) return input;
  const result = resolvePurposeStudioHandoffDisplay({
    family: input.family,
    cq: input.cq,
    service: input.service,
    registry: input.registry,
  });

  return Response.json(result, {
    headers: {
      'cache-control': 'private, no-store',
    },
  });
}

export async function handlePurposeAvailabilityRequestAsync(request, params, context) {
  const input = readPurposeAvailabilityInput(request, params, context);
  if (input instanceof Response) return input;
  const result = await resolvePurposeStudioHandoffDisplayAsync(input);
  return Response.json(result, {
    headers: {
      'cache-control': 'private, no-store',
    },
  });
}
