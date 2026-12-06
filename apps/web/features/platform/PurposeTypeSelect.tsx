'use client';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Select, type SelectOption} from '@/ui';
import {completeOptionBatch, createVisibleOptionQueue, pendingOptionVerdict, settleVisibleOptionVerdict} from './studio-option-verdict.mjs';

/** Parent keys this component by family and normalized CQ, so old verdicts
 * never enable a choice for a different material/content selection. */
export function PurposeTypeSelect({base, query, value, options}: {base:string; query:string; value:string; options:SelectOption[]}) {
  const router = useRouter();
  const queue = useMemo(() => createVisibleOptionQueue(), []);
  const controllers = useRef(new Set<AbortController>());
  const mounted = useRef(true);
  const [verdict, setVerdict] = useState(() => pendingOptionVerdict(options, 0));
  const allowed = useMemo(() => new Set(options.map(o => o.value).filter(Boolean)), [options]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; controllers.current.forEach(c => c.abort()); controllers.current.clear(); };
  }, []);
  const show = useCallback((values: string[]) => {
    void queue.show(values.filter(v => allowed.has(v)), async (batch: string[]) => {
      if (!mounted.current) return false;
      const controller = new AbortController();
      controllers.current.add(controller);
      try {
        const response = await fetch(base + '/type-availability', {
          method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({query, values:batch}), signal:controller.signal,
        });
        if (!response.ok) throw Error('Core 판정 요청 실패 (' + response.status + ')');
        const {results} = await response.json();
        if (!completeOptionBatch(batch, results)) throw Error('Core 판정 응답이 완전하지 않습니다.');
        if (!mounted.current || controller.signal.aborted) return false;
        setVerdict(previous => settleVisibleOptionVerdict(previous, batch, results));
        return true;
      } catch (error) {
        if (mounted.current && !controller.signal.aborted) setVerdict(previous => settleVisibleOptionVerdict(previous, batch, null, error instanceof Error ? error.message : 'Core 판정 실패'));
        return false;
      } finally { controllers.current.delete(controller); }
    });
  }, [queue, allowed, base, query]);
  return <Select id="q-type" label="타이포 시스템" value={value} placeholder="맥락 기본"
    options={verdict.options} data-verdict-status={verdict.status} onOpen={queue.reopen} onOptionsInView={show}
    onChange={next => {
      // Use the normalized state for which Core approved the choice, not a stale URL.
      const q = new URLSearchParams(query);
      if (next) q.set('type', next); else q.delete('type');
      router.replace(q.size ? base + '?' + q.toString() : base, {scroll:false});
    }} />;
}
