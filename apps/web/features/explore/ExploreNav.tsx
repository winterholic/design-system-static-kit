import Link from 'next/link';
import {EXPLORE_VIEWS, exploreViewHref} from './explore-workspace.mjs';
import styles from './list.module.css';

export function ExploreNav({active, availableCases = true}: {active:string; availableCases?:boolean}) {
  return <nav className={styles.workspaceNav} aria-label="Explore 탐색 방식">
    {EXPLORE_VIEWS.filter(item => availableCases || !['cases','compare'].includes(item.id)).map(item =>
      <Link key={item.id} href={exploreViewHref(item.id)} prefetch={false} aria-current={item.id===active?'page':undefined}>{item.label}</Link>
    )}
  </nav>;
}
