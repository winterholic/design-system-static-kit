'use client';
import {useState} from 'react';
import {LiveThumb} from '../explore/LiveThumb';
import styles from './workspace-library.module.css';

const devices=[1280,390] as const;
type Device=typeof devices[number];

/** Display-only viewport. A width change resizes the same sandboxed document;
 * never request another Core assembly or discard the user's local draft. */
export function WorkspaceLibraryPreview({src,title}:{src:string;title:string}){
 const [device,setDevice]=useState<Device>(1280);
 return <div className={styles.devicePreview} data-testid="workspace-library-device-preview" data-device={device}>
  <div className={styles.deviceControls} role="group" aria-label="견본 화면 폭">
   {devices.map(width=><button key={width} type="button" aria-pressed={width===device} onClick={()=>setDevice(width)}>{width===390?'모바일 390':'데스크톱 1280'}</button>)}
   <span className={styles.muted}>같은 견본 · 화면 폭만 변경</span>
  </div>
  <div className={styles.deviceStage} style={{maxWidth:device}}>
   <LiveThumb key={src} src={src} title={title} width={device} height={device===390?844:900} interactive retainOnScroll/>
  </div>
 </div>;
}
