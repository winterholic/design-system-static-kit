'use client';

import {useState, type ReactNode} from 'react';
import {Button} from '@/ui';
import {specimenPage} from './specimen-model.mjs';
import styles from './components.module.css';

type Specimen = {id: string; label: string; render: () => ReactNode; select?: () => void};
export function SpecimenGallery({rows, geometry, label}: {rows: Specimen[]; geometry: string; label: string}) {
  const [page, setPage] = useState(0);
  const slice = specimenPage(rows, page, geometry);
  return <section aria-label={label} data-testid="specimen-gallery" data-geometry={geometry} className={styles.specimenGallery}>
    <div className={styles.specimenHeader}><h3>{label}</h3><p>{slice.total ? slice.start + 1 : 0}–{slice.end} / {slice.total}</p></div>
    <div className={styles.specimenGrid} data-geometry={geometry}>
      {slice.items.map((row: Specimen) => <article key={row.id} className={styles.specimenCell} data-specimen={row.id}>
        <h4>{row.label}</h4>
        {row.render()}
        {row.select ? <Button variant="secondary" onClick={row.select}>Playground에서 사용</Button> : null}
      </article>)}
    </div>
    {slice.total > slice.end - slice.start ? <div className={styles.pager}>
      <Button variant="secondary" disabled={slice.start === 0} onClick={() => setPage(Math.max(0, page - 1))}>이전 견본</Button>
      <Button variant="secondary" disabled={slice.end >= slice.total} onClick={() => setPage(page + 1)}>다음 견본</Button>
    </div> : null}
  </section>;
}
