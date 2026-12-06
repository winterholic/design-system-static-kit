'use client';
import Link from 'next/link';
import type {KeyboardEvent} from 'react';
import styles from './components.module.css';

export function PurposeDetailNav({tabs, active}: {tabs: {id: string; label: string; href: string}[]; active: string}) {
  function move(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const links = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>('[role="tab"]')];
    const current = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (current < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + links.length) % links.length;
    links[next].focus();
  }
  return <div className={styles.detailTabList} role="tablist" aria-label="컴포넌트 상세 탭" onKeyDown={move}>
    {tabs.map(tab => <Link key={tab.id} id={'purpose-tab-' + tab.id} role="tab" aria-selected={active === tab.id}
      aria-controls={active === tab.id ? 'purpose-detail-panel' : undefined} tabIndex={active === tab.id ? 0 : -1}
      className={styles.detailTab} href={tab.href} prefetch={false} scroll={false}
      onKeyDown={event => {if (event.key === ' ') {event.preventDefault(); event.currentTarget.click();}}}
      style={{display:'inline-flex', alignItems:'center', textDecoration:'none'}}>{tab.label}</Link>)}
  </div>;
}
