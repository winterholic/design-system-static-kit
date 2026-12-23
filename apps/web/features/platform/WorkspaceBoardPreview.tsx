'use client';
import {useState} from 'react';
import styles from './workspace-library.module.css';

/** A board can contain up to three large isolated documents. Load it only
 * after explicit intent; preserve its local state when merely collapsing.
 * A different exact board URL gets a fresh iframe (no stale draft/replay). */
export function WorkspaceBoardPreview({src,count,layout,mode,version}:{src:string;count:number;layout:string;mode:string;version:number}){
 const [open,setOpen]=useState(false);
 const [loadedSrc,setLoadedSrc]=useState<string|null>(null);
 const visible=open&&loadedSrc===src;
 return <section id="workspace-board-review" className={styles.boardReview} aria-label="조립 보드 미리보기" data-testid="workspace-board-review">
  <div className={styles.boardReviewHead}><div><h2>조립 보드 검토</h2><p className={styles.muted}>{count}개 독립 견본 · {layout==='columns'?'나란히 배치':'세로 배치'} · {mode==='dark'?'다크':'라이트'} · v{version}</p></div>
   <button type="button" aria-expanded={visible} aria-controls="workspace-board-document" onClick={()=>{if(visible)setOpen(false);else{setLoadedSrc(src);setOpen(true);}}}>{visible?'보드 미리보기 접기':'보드 미리보기 열기'}</button>
  </div>
  <p className={styles.muted}>패널별로 조작할 수 있습니다. 서로의 데이터는 연동되지 않으며, 보드 구성이 변경되면 기존 로컬 편집은 초기화됩니다. 내보내기는 원본 견본을 사용합니다.</p>
  <div id="workspace-board-document" hidden={!visible}>
   {loadedSrc===src&&<iframe key={src} title="조립 보드 실제 미리보기" src={src} sandbox="allow-scripts" className={styles.boardFrame}/>}
  </div>
 </section>;
}
