'use client';

import {useEffect, useState} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import styles from './platform.module.css';

export type HandoffResult = {
  allowed: boolean;
  handoff: {
    pagePurpose: {id: string; label: string; context?: string};
    href: string;
  } | null;
  handoffReason: string | null;
};

const handoffCache = new Map<string, HandoffResult>();
const inFlightPromises = new Map<string, Promise<HandoffResult>>();

type Props = {
  familyId: string;
  visual: string;
  visualLabel: string;
  basePath: string;
  initialResult: HandoffResult | null;
};

export function PurposeStudioHandoffClient({
  familyId,
  visual,
  visualLabel,
  basePath,
  initialResult,
}: Props) {
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  const currentKey = `${basePath}?${searchString}`;

  // Seeding cache with server-verified baseline
  if (initialResult && !handoffCache.has(currentKey)) {
    handoffCache.set(currentKey, initialResult);
    if (!handoffCache.has(basePath)) {
      handoffCache.set(basePath, initialResult);
    }
  }

  const [state, setState] = useState<{key: string; result: HandoffResult | null}>(() => {
    const cached = handoffCache.get(currentKey) ?? (searchString === '' ? initialResult : null);
    return {key: currentKey, result: cached};
  });

  if (state.key !== currentKey) {
    const cached = handoffCache.get(currentKey) ?? (searchString === '' ? initialResult : null);
    setState({key: currentKey, result: cached});
  }

  useEffect(() => {
    let cancelled = false;

    if (handoffCache.has(currentKey)) {
      const cached = handoffCache.get(currentKey)!;
      setState({key: currentKey, result: cached});
      return;
    }

    const query = searchString ? `?${searchString}` : '';
    const fetchUrl = `${basePath}/availability${query}`;

    let promise = inFlightPromises.get(currentKey);
    if (!promise) {
      promise = fetch(fetchUrl, {cache: 'no-store'})
        .then(async res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return (await res.json()) as HandoffResult;
        })
        .finally(() => {
          inFlightPromises.delete(currentKey);
        });
      inFlightPromises.set(currentKey, promise);
    }

    promise
      .then(data => {
        handoffCache.set(currentKey, data);
        if (cancelled) return;
        setState({key: currentKey, result: data});
      })
      .catch(() => {
        const fallback: HandoffResult = {
          allowed: false,
          handoff: null,
          handoffReason: '판정 요청에 실패했습니다.',
        };
        handoffCache.set(currentKey, fallback);
        if (cancelled) return;
        setState({key: currentKey, result: fallback});
      });

    return () => {
      cancelled = true;
    };
  }, [basePath, currentKey, searchString]);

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
    <p className="note" data-testid="assemble-pending">
      {activeResult.handoffReason ?? '이 목적 패밀리와 맞는 페이지 유형을 찾지 못했습니다.'} 선택한 변형·속성·콘텐츠는 바꾸지 않았습니다.
    </p>
  );
}
