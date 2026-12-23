'use client';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {LiveThumb} from '../explore/LiveThumb';
import {studioDeviceOf} from './studio-device-state.mjs';
import {visualStudyHref} from './visual-study-href.mjs';
import styles from './visual-study.module.css';

type Selection={left:string;right:string;mode:string;device:number};
type Preset={id:string;label:string;status:string};
export function VisualStudyControls({selection,presets}:{selection:Selection;presets:Preset[]}){
 const router=useRouter(),params=useSearchParams(),device=studioDeviceOf(params.toString());
 const current={...selection,device};
 // Keep unsaved comparison choices until Apply. A presentation-only apply
 // updates history without replacing either sandboxed document.
 return <form key={JSON.stringify([selection.left,selection.right,selection.mode])} action="/studio/visual-study" method="get" className={styles.controls} onSubmit={event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  const next={left:String(data.get('left')),right:String(data.get('right')),mode:String(data.get('mode')),device:Number(data.get('device'))};
  const href=visualStudyHref(next);
  if(next.left===current.left&&next.right===current.right&&next.mode===current.mode){
   if(next.device!==device)window.history.replaceState(null,'',href);
   return;
  }
  router.push(href);
 }}>
  <label>왼쪽 시각 언어<select name="left" defaultValue={selection.left}>{presets.map(p=><option value={p.id} key={p.id}>{p.label} · {p.status==='candidate'?'후보':'등록'}</option>)}</select></label>
  <label>오른쪽 시각 언어<select name="right" defaultValue={selection.right}>{presets.map(p=><option value={p.id} key={p.id}>{p.label} · {p.status==='candidate'?'후보':'등록'}</option>)}</select></label>
  <label>색 모드<select name="mode" defaultValue={selection.mode}><option value="light">라이트</option><option value="dark">다크</option></select></label>
  <label>미리보기 폭<select key={device} name="device" defaultValue={String(device)}><option value="1280">1280</option><option value="390">390</option></select></label>
  <button type="submit">비교 적용</button><Link href={visualStudyHref({...current,left:current.right,right:current.left})} prefetch={false}>좌우 교체</Link>
 </form>;
}

export function VisualStudyPreview({src,title}:{src:string;title:string}){
 const params=useSearchParams(),device=studioDeviceOf(params.toString());
 return <div className={styles.deviceStage} style={{maxWidth:device}} data-device={device}>
  <LiveThumb key={src} src={src} title={title} width={device} height={device===390?1200:1050} interactive retainOnScroll/>
 </div>;
}
