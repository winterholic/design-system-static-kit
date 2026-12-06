'use client';
import Link from 'next/link';
import {usePathname, useSearchParams} from 'next/navigation';
import type {ComponentProps, ReactNode} from 'react';
import {studioDeviceOf, studioHrefWithDevice} from './studio-device-state.mjs';
import styles from './platform.module.css';

/** Use only for links which retain the current preview device, not links
 * that intentionally select a different device or leave the assembly flow. */
export function StudioDeviceLink({href, ...props}: Omit<ComponentProps<typeof Link>, 'href'> & {href:string}) {
  const params = useSearchParams();
  const device = studioDeviceOf(params.toString());
  return <Link {...props} href={studioHrefWithDevice(href, device)} />;
}

/** Next's native history integration updates search params without an RSC
 * request. Both preview nodes were described by the server from one Core
 * request; only the active node mounts and requests its image. */
export function StudioDevicePreview({desktop, mobile, error}: {desktop?:ReactNode; mobile?:ReactNode; error?:ReactNode}) {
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
    {error ?? (device === 390 ? mobile : desktop)}
  </>;
}
