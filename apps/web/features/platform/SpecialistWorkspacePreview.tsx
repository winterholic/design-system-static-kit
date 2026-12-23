'use client';
import Link from 'next/link';
import {usePathname,useSearchParams} from 'next/navigation';
import type {ComponentProps} from 'react';
import {LiveThumb} from '../explore/LiveThumb';
import {studioDeviceOf} from './studio-device-state.mjs';
import styles from './platform.module.css';
import previewStyles from './workspace-library.module.css';

function withDevice(href:string,device:number){
 const url=new URL(href,'http://studio.local');
 url.searchParams.set('device',String(device));
 return url.pathname+url.search+url.hash;
}

/** Keep the current presentation width on real preset/mode navigation. */
export function SpecialistDeviceLink({href,...props}:Omit<ComponentProps<typeof Link>,'href'>&{href:string}){
 const params=useSearchParams();
 return <Link {...props} href={withDevice(href,studioDeviceOf(params.toString()))}/>;
}

/** A device link has an ordinary deep-link fallback, but the normal click is
 * presentation-only: update the URL without running the server page again. */
export function SpecialistDeviceControls(){
 const pathname=usePathname(),params=useSearchParams(),query=params.toString(),device=studioDeviceOf(query);
 return <ul className={styles.chips} aria-label="화면 폭">
  {([1280,390] as const).map(width=>{
   const href=withDevice(pathname+(query?'?'+query:''),width);
   return <li key={width}><a href={href} aria-current={device===width?'true':undefined} onClick={event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();if(device!==width)window.history.replaceState(null,'',href);
   }}>{width===390?'모바일 390':'데스크톱 1280'}</a></li>;
  })}
 </ul>;
}

type Selection={preset:string;mode:string;device:number};
export function SpecialistWorkspacePreview({testId,selection,heading,src,title}:{testId:string;selection:Selection;heading:string;src:string;title:string}){
 const params=useSearchParams(),device=studioDeviceOf(params.toString());
 return <section data-testid={testId} data-selection={JSON.stringify({...selection,device})}>
  <h2 className="section-title">{heading}</h2>
  <div className={previewStyles.deviceStage} style={{maxWidth:device}}>
   <LiveThumb key={src} src={src} title={title} width={device} height={device===390?844:900} interactive retainOnScroll/>
  </div>
  <p><a href={src} target="_blank" rel="noreferrer">실제 HTML 열기</a></p>
 </section>;
}
