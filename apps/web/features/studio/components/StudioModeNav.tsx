import Link from 'next/link';
import styles from './studio-mode.module.css';

/** Shared mode entry. Never convert or overwrite the other editor's document. */
export function StudioModeNav({active,assembleEnabled}:{active:'assembly'|'document'|'workspaces';assembleEnabled:boolean}){
  return <nav className={styles.modeNav} aria-label="Studio 작업 방식">
    {assembleEnabled?(active==='assembly'?<span aria-current="page">디자인 조립</span>:<Link href="/studio/assemble" prefetch={false}>새 디자인 조립</Link>):null}
    {assembleEnabled?(active==='workspaces'?<span aria-current="page">전문 작업 공간</span>:<Link href="/studio/workspaces" prefetch={false}>전문 작업 공간</Link>):null}
    {assembleEnabled?<Link href="/studio/purpose-recipes" prefetch={false}>목적 재료 조립 경로</Link>:null}
    {active==='document'?<span aria-current="page">문서·템플릿 편집</span>:<Link href="/studio" prefetch={false}>문서·템플릿 편집으로</Link>}
  </nav>;
}
