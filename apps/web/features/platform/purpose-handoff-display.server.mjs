import {PLATFORM_CONTRACT_VERSION, CONTRACT_VERSION, catalogSnapshot} from '@winterholic/design-system-static-kit/service';
import {computeFamilySignature, evaluatePurposeStudioHandoff, isDefaultCQ, readCQ} from './purpose-handoff.mjs';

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
  const currentCq = cq ?? readCQ({}, family, registry);

  if (baselineModule && isDefaultCQ(family, currentCq)) {
    const expectedEngine = `${PLATFORM_CONTRACT_VERSION}/${CONTRACT_VERSION}`;
    const expectedCatalog = catalogSnapshot().version;
    const baselineVersion = baselineModule.HANDOFF_BASELINE_VERSION;
    const baselineCatalog = baselineModule.HANDOFF_CATALOG_VERSION;

    if (baselineVersion === expectedEngine && baselineCatalog === expectedCatalog) {
      const cached = baselineModule.HANDOFF_BASELINE?.[family.id];
      const expectedMaterialVersion = family.supportedVersions?.materialVersion ?? family.version ?? '1.0.0';

      if (cached && cached.materialVersion === expectedMaterialVersion) {
        const currentSig = computeFamilySignature(family);
        if (cached.signature === currentSig) {
          return {
            allowed: cached.allowed,
            handoff: cached.allowed ? {
              pagePurpose: cached.pagePurpose,
              href: cached.href,
            } : null,
            handoffReason: cached.handoffReason,
          };
        }
      }
    }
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
