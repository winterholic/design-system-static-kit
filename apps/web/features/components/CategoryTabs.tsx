'use client';

import type {KeyboardEvent} from 'react';
import styles from './components.module.css';
import {CATALOG_CATEGORIES} from './catalog-model.mjs';
import {CATALOG_NAV_GROUPS} from './catalog-presentation.mjs';

export function CategoryTabs({selected, counts, onSelect}: {
  selected: string;
  counts: Record<string, number>;
  onSelect: (category: string) => void;
}) {
  const categories = CATALOG_NAV_GROUPS.flatMap(group => group.ids);
  function move(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    const index = categories.indexOf(id);
    let next: number;
    switch (event.key) {
      case 'ArrowDown': case 'ArrowRight': next = (index + 1) % categories.length; break;
      case 'ArrowUp': case 'ArrowLeft': next = (index + categories.length - 1) % categories.length; break;
      case 'Home': next = 0; break;
      case 'End': next = categories.length - 1; break;
      default: return;
    }
    event.preventDefault();
    // Manual activation: arrow navigation does not fetch another category until Enter/Space.
    document.getElementById('catalog-tab-' + categories[next])?.focus();
  }
  return (
    <div className={styles.categoryScroller} aria-label="카테고리" data-layout-scroll>
      <div className={styles.categoryTabs} role="tablist" aria-label="컴포넌트 카테고리">
        {CATALOG_NAV_GROUPS.map(group => (
          <div className={styles.categoryGroup} key={group.label} role="presentation">
            <span className={styles.categoryGroupTitle} aria-hidden="true">{group.label}</span>
            <div className={styles.categoryGroupItems} role="presentation">
              {group.ids.map(id => {
                const label = CATALOG_CATEGORIES.find(item => item.id === id)?.label ?? id;
                return <button key={id} type="button" role="tab" aria-selected={selected === id} aria-controls="catalog-panel"
                  tabIndex={selected === id ? 0 : -1} id={'catalog-tab-' + id} className={styles.categoryTab}
                  onKeyDown={event => move(event, id)} onClick={() => onSelect(id)}>
                  {label}<span className={styles.tabCount}>{counts[id] ?? 0}</span>
                </button>;
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
