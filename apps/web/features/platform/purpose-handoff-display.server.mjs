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
      allowed: cached.allowed,
      handoff: cached.allowed ? {pagePurpose: cached.pagePurpose, href: cached.href} : null,
      handoffReason: cached.handoffReason,
    };
  }

  // Fallback: 실제 Core evaluator 실행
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
