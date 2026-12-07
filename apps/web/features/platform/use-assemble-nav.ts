'use client';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';

/** 조립 흐름의 컨트롤. 상태는 모두 주소 쿼리에 있고, 재료 교체는 push 라서 뒤로 가기가 직전 선택으로 되돌린다. */
export function useNav() {
  const router = useRouter(), pathname = usePathname(), params = useSearchParams();
  return {
    set(patch: Record<string, string | null>, mode: 'push' | 'replace' = 'push') {
      const current = typeof window !== 'undefined' ? window.location.search : params.toString();
      const q = new URLSearchParams(current);
      for (const [k, v] of Object.entries(patch)) { if (v === null || v === '') q.delete(k); else q.set(k, v); }
      const s = q.toString();
      router[mode](s ? `${pathname}?${s}` : pathname, {scroll: false});
    },
    back: () => router.back(),
  };
}

