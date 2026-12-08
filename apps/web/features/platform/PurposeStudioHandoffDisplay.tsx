import {getCachedPurposeStudioHandoffBaseline} from './purpose-handoff-display.server.mjs';
import {cqHref} from './purpose-handoff.mjs';
import {PurposeStudioHandoffClient} from './PurposeStudioHandoffClient';
import type {PurposeFamily} from './types';
import type {CQ, CQRegistry, HandoffService} from './purpose-handoff.mjs';

type Props = {
  family: PurposeFamily;
  cq: CQ;
  service?: HandoffService;
  registry: CQRegistry;
  visualLabels: Record<string, string>;
  singlePlacementHref?: string;
};

export function PurposeStudioHandoffDisplay({family, cq, registry, visualLabels, singlePlacementHref}: Props) {
  const cached = getCachedPurposeStudioHandoffBaseline({family, cq, registry});
  const initialResult = cached.hit ? {
    allowed: cached.allowed,
    handoff: cached.handoff,
    handoffReason: cached.handoffReason,
  } : null;

  const basePath = `/components/purpose/${family.id.slice('purpose:'.length).replace('.', '/')}`;
  const normalizedQuery = cqHref('', family, cq).replace(/^\?/, '');

  return (
    <PurposeStudioHandoffClient
      familyId={family.id}
      visual={cq.visual}
      visualLabel={visualLabels[cq.visual] ?? cq.visual}
      basePath={basePath}
      normalizedQuery={normalizedQuery}
      initialResult={initialResult}
      singlePlacementHref={singlePlacementHref}
    />
  );
}
