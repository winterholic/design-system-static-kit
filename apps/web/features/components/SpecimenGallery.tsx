'use client';

import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Button} from '@/ui';
import {specimenPage} from './specimen-model.mjs';
import styles from './components.module.css';

type Specimen = {id: string; label: string; render: () => ReactNode};
// Comparison pages are already bounded to 2 or 4 specimens. Mount each
// near the viewport once, then retain it for this page so scrolling back
// does not trigger another compilation or reset its interactive state.
function DeferredSpecimen({row, geometry}: {row: Specimen; geometry: string}) {
  const cell = useRef<HTMLElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const target = cell.current;
    if (!target || mounted) return;
    if (typeof IntersectionObserver === 'undefined') { setMounted(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setMounted(true);
        observer.disconnect();
      }
    }, {rootMargin: '200px 0px'});
    observer.observe(target);
    return () => observer.disconnect();
  }, [mounted]);
  const height = geometry === 'compact' ? 220 : geometry === 'control' ? 300 : 420;
  return <article ref={cell} className={styles.specimenCell} data-specimen={row.id} data-preview-mounted={mounted}>
    <h4>{row.label}</h4>
    {mounted ? row.render() : <div style={{minHeight: height}}><p className={styles.note}>화면에 가까워지면 견본을 불러옵니다.</p></div>}
  </article>;
}

export function SpecimenGallery({rows, geometry, label}: {rows: Specimen[]; geometry: string; label: string}) {
  const [page, setPage] = useState(0);
  const slice = specimenPage(rows, page, geometry);
  return <section aria-label={label} data-testid="specimen-gallery" data-geometry={geometry} className={styles.specimenGallery}>
    <div className={styles.specimenHeader}><h3>{label}</h3><p>{slice.total ? slice.start + 1 : 0}–{slice.end} / {slice.total}</p></div>
    <div className={styles.specimenGrid} data-geometry={geometry}>
      {slice.items.map((row: Specimen) => <DeferredSpecimen key={row.id} row={row} geometry={geometry} />)}
    </div>
    {slice.total > slice.end - slice.start ? <div className={styles.pager}>
      <Button variant="secondary" disabled={slice.start === 0} onClick={() => setPage(Math.max(0, page - 1))}>이전 견본</Button>
      <Button variant="secondary" disabled={slice.end >= slice.total} onClick={() => setPage(page + 1)}>다음 견본</Button>
    </div> : null}
  </section>;
}
