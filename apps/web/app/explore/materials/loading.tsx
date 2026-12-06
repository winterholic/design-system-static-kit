import {PageShell} from '@/shell/PageShell';
import {ExploreNav} from '@/features/explore/ExploreNav';

export default function Loading() {
  return <PageShell eyebrow="Explore · Materials" title="재료 조합 비교" lead="등록된 재료를 같은 페이지 목적에 적용합니다.">
    <ExploreNav active="compare" />
    <p role="status" aria-live="polite">재료의 호환 여부와 비교 결과를 확인하는 중입니다.</p>
  </PageShell>;
}
