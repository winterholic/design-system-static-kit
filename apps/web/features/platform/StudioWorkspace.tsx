'use client';
import {useState,type ReactNode} from 'react';
import styles from './platform.module.css';
import {Button} from '@/ui';

/** Presentation state only. The server slots keep the same URL/Core contracts.
 * Existing deep links expose the controls immediately; mobile users may focus
 * on the preview or open inspection without triggering an assembly request. */
export function StudioWorkspace({id,controlLabel,controls,preview,inspector,initialInspectorOpen=false}:{id:string;controlLabel:string;controls:ReactNode;preview:ReactNode;inspector:ReactNode;initialInspectorOpen?:boolean}) {
  const [controlsOpen,setControlsOpen]=useState(true);
  const [inspectorOpen,setInspectorOpen]=useState(initialInspectorOpen);
  return <div className={styles.workspace} data-testid="studio-workspace" data-controls-open={controlsOpen} data-inspector-open={inspectorOpen}>
    <div className={styles.workspaceMobileBar} aria-label="작업 패널">
      <Button aria-expanded={controlsOpen} aria-controls={id+'-materials'} onClick={()=>setControlsOpen(value=>!value)}>{controlsOpen?controlLabel+' 접기':controlLabel+' 열기'}</Button>
      {controlsOpen?<a href={'#'+id+'-materials'}>{controlLabel}으로 이동</a>:null}
      <a href={'#'+id+'-preview'}>미리보기로 이동</a>
      <Button aria-expanded={inspectorOpen} aria-controls={id+'-inspector'} onClick={()=>setInspectorOpen(value=>!value)}>{inspectorOpen?'검사 근거 접기':'검사 근거 열기'}</Button>
    </div>
    <section className={styles.workspacePreview} id={id+'-preview'} aria-label="미리보기 작업영역">{preview}</section>
    <section className={styles.workspaceMaterials} id={id+'-materials'} aria-label={controlLabel}><h3 className={styles.ctlTitle}>{controlLabel}</h3>{controls}</section>
    <aside className={styles.workspaceInspector} id={id+'-inspector'} aria-label="검사 및 추천 근거"><h3 className={styles.ctlTitle}>검사 및 추천 근거</h3>{inspector}</aside>
  </div>;
}
