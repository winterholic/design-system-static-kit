import Link from 'next/link';
import {platformReady} from '@/features/platform/platform.server';
import styles from './materials.module.css';

const SECTIONS = [
  {id: 'overview', href: '/materials', label: '개요'},
  {id: 'color', href: '/materials/palettes', label: '색상 작업대'},
  {id: 'typography', href: '/materials/typography', label: '타이포그래피'},
  {id: 'styles', href: '/materials/styles', label: '표면·모션·상태'},
  {id: 'foundations', href: '/materials/foundations', label: '기초 재료'},
] as const;
export type MaterialsSection = (typeof SECTIONS)[number]['id'] | 'palettes';

/** Materials 안의 화면 이동. 상단 메뉴와 겹치지 않게 한 줄짜리 하위 내비게이션으로 둔다. */
export function MaterialsNav({current}: {current: MaterialsSection}) {
  const ready = platformReady();
  return (
    <nav className={styles.subnav} aria-label="재료 종류">
      {SECTIONS.filter(s => ready || s.id !== 'styles').map(s => <Link key={s.id} href={s.id === 'color' && !ready ? '/materials/color' : s.href} prefetch={false} className={styles.subLink} aria-current={s.id === current || (s.id === 'color' && current === 'palettes') ? 'page' : undefined}>{s.label}</Link>)}
    </nav>
  );
}
