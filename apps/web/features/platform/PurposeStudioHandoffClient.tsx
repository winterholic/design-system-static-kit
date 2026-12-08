'use client';

import {useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import styles from './platform.module.css';
import {
  createHandoffCache,
  type HandoffResult,
  type PurposeStudioHandoffCache,
} from './purpose-handoff-cache';

export type {HandoffResult, PurposeStudioHandoffCache};
export {createHandoffCache};

type Props = {
  familyId: string;
  visual: string;
  visualLabel: string;
  basePath: string;
  normalizedQuery?: string;
  initialResult: HandoffResult | null;
  singlePlacementHref?: string;
};

export function PurposeStudioHandoffClient({
  familyId,
  visual,
  visualLabel,
  basePath,
  normalizedQuery,
  initialResult,
  singlePlacementHref,
}: Props) {
  const searchParams = useSearchParams();
  const searchString = normalizedQuery !== undefined ? normalizedQuery : searchParams.toString();
  const currentKey = `${basePath}?${searchString}`;

  const cacheRef = useRef<PurposeStudioHandoffCache | null>(null);
  if (!cacheRef.current) {
    cacheRef.current = createHandoffCache();
  }
  const cache = cacheRef.current;
  const inFlightRef = useRef<Map<string, Promise<HandoffResult>>>(new Map());

  // Seed cache with server-verified baseline for current selection
  if (initialResult && !cache.has(currentKey)) {
    cache.set(currentKey, initialResult);
  }

  const [state, setState] = useState<{key: string; result: HandoffResult | null}>(() => {
    const cached = cache.get(currentKey) ?? initialResult;
    return {key: currentKey, result: cached};
  });

  if (state.key !== currentKey) {
    const cached = cache.get(currentKey) ?? null;
    setState({key: currentKey, result: cached});
  }

  useEffect(() => {
    let cancelled = false;

    if (cache.has(currentKey)) {
      const cached = cache.get(currentKey)!;
      setState({key: currentKey, result: cached});
      return;
    }

    const query = searchString ? `?${searchString}` : '';
    const fetchUrl = `${basePath}/availability${query}`;

    let promise = inFlightRef.current.get(currentKey);
    if (!promise) {
      promise = fetch(fetchUrl, {cache: 'no-store'})
        .then(async res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return (await res.json()) as HandoffResult;
        })
        .finally(() => {
          inFlightRef.current.delete(currentKey);
        });
      inFlightRef.current.set(currentKey, promise);
    }

    promise
      .then(data => {
        // Cache successful evaluation
        cache.set(currentKey, data);
        if (cancelled) return;
        setState({key: currentKey, result: data});
      })
      .catch(() => {
        // Do NOT cache network/server errors permanently.
        // This allows subsequent selection navigation to retry and recover cleanly.
        if (cancelled) return;
        const fallback: HandoffResult = {
          allowed: false,
          handoff: null,
          handoffReason: '판정 요청에 실패했습니다.',
        };
        setState({key: currentKey, result: fallback});
      });

    return () => {
      cancelled = true;
    };
  }, [basePath, cache, currentKey, searchString]);

  const activeResult = state.key === currentKey ? state.result : null;

  if (!activeResult) {
    return (
      <p className="note" data-testid="assemble-pending">
        Studio 전달을 확인하는 중입니다. 선택한 변형·속성·콘텐츠를 유지하고 있습니다.
      </p>
    );
  }

  if (activeResult.allowed && activeResult.handoff) {
    return (
      <p>
        <Link
          href={activeResult.handoff.href}
          className={styles.chipLink}
          data-testid="to-assemble"
        >
          Studio에서 페이지로 조립하기
        </Link>{' '}
        <span className={styles.meta}>
          {activeResult.handoff.pagePurpose.label}에 {familyId} · {visualLabel} 선택을 전달합니다.
        </span>
      </p>
    );
  }

  return (
    <div>
      <p className="note" data-testid="assemble-pending">
        {activeResult.handoffReason ?? '이 목적 패밀리와 맞는 페이지 유형을 찾지 못했습니다.'} 선택한 변형·속성·콘텐츠는 바꾸지 않았습니다.
      </p>
      {singlePlacementHref && activeResult.handoffReason !== '판정 요청에 실패했습니다.' ? (
        <p>
          <Link href={singlePlacementHref} prefetch={false} scroll={false} className={styles.chipLink} data-testid="find-single-placement">
            단일 컴포넌트 배치 위치 찾기
          </Link>{' '}
          <span className={styles.meta}>현재 선택을 유지한 채 적합한 슬롯을 Core로 확인합니다. 조립 가능 여부는 아직 확정되지 않았습니다.</span>
        </p>
      ) : null}
    </div>
  );
}
