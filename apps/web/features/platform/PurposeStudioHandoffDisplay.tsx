import Link from 'next/link';
import {resolvePurposeStudioHandoffDisplayAfterYield} from './purpose-handoff-display.server.mjs';
import type {PurposeFamily} from './types';
import type {CQ, CQRegistry, HandoffService} from './purpose-handoff.mjs';
import styles from './platform.module.css';

type Props = {
  family: PurposeFamily;
  cq: CQ;
  service: HandoffService;
  registry: CQRegistry;
  visualLabels: Record<string, string>;
  context: string;
};

export async function PurposeStudioHandoffDisplay({family, cq, service, registry, visualLabels, context}: Props) {
  const {handoff, handoffReason} = await resolvePurposeStudioHandoffDisplayAfterYield({family, cq, service, registry});
  return handoff
    ? <p><Link href={handoff.href} replace scroll={false} className={styles.chipLink} data-testid="to-assemble">Studio에서 페이지로 조립하기</Link> <span className={styles.meta}>{handoff.pagePurpose.label}에 {family.id} · {visualLabels[cq.visual] ?? cq.visual} 선택을 전달합니다.</span></p>
    : <p className="note" data-testid="assemble-pending">{handoffReason ?? '이 목적 패밀리와 맞는 페이지 유형을 찾지 못했습니다.'} 선택한 변형·속성·콘텐츠는 바꾸지 않았습니다. {context} 기준으로 판정했습니다.</p>;
}
