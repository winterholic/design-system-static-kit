'use client';
import Link from 'next/link';
import {usePathname, useSearchParams} from 'next/navigation';
import type {ComponentProps, CSSProperties, ReactNode} from 'react';
import {studioDeviceOf, studioHrefWithDevice} from './studio-device-state.mjs';
import styles from './platform.module.css';
import thumbStyles from '../explore/thumb.module.css';

/** Use only for links which retain the current preview device, not links
 * that intentionally select a different device or leave the assembly flow. */
export function StudioDeviceLink({href, ...props}: Omit<ComponentProps<typeof Link>, 'href'> & {href:string}) {
  const params = useSearchParams();
  const device = studioDeviceOf(params.toString());
  return <Link {...props} href={studioHrefWithDevice(href, device)} />;
}

/** Pass one exact render URL, not two server-rendered eager image elements.
 * React can emit resource hints while serializing even an inactive element.
 * Width/height remain presentation-only; the validated Core request is unchanged. */
export function StudioDevicePreview({src, title, error}: {src?:string; title?:string; error?:ReactNode}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  const device = studioDeviceOf(query);
  return <>
    <ul className={styles.chips} aria-label="화면 폭">
      {([1280,390] as const).map(width => {
        const href = studioHrefWithDevice(pathname + (query ? '?' + query : ''), width);
        return <li key={width}><a href={href} aria-current={device === width ? 'true' : undefined}
          onClick={event => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (device !== width) window.history.replaceState(null, '', href);
          }}>{width === 1280 ? '데스크톱 1280' : '모바일 390'}</a></li>;
      })}
    </ul>
    {error ?? (src ? <StudioPreviewImage src={src} title={title ?? '조립 미리보기'} width={device} /> : null)}
  </>;
}

function StudioPreviewImage({src,title,width}: {src:string; title:string; width:390|1280}) {
  const height=width===390?844:800;
  const url=`${src}&part=svg&w=${width}&h=${height}`;
  return <div className={thumbStyles.box} style={{aspectRatio:`${width} / ${height}`,'--w':`${width}px`,'--h':`${height}px`} as CSSProperties} data-preview="dynamic">
    <img src={url} alt={`${title} ${width}px`} width={width} height={height} loading="eager" decoding="async" className={thumbStyles.image} />
  </div>;
}
