'use client';
import {useSearchParams} from 'next/navigation';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Select, type SelectOption} from '@/ui';
import {useNav} from './use-assemble-nav';
import {studioOptionQuery} from './studio-device-state.mjs';
import {completeOptionBatch, splitOptionBatches, createVisibleOptionQueue, optionVerdictForScope, pendingOptionVerdict, settleOptionVerdict, settleVisibleOptionVerdict} from './studio-option-verdict.mjs';

type SwapSelectProps = {id: string; label: string; param: string; value: string; options: SelectOption[]; placeholder?: string; hint?: string; className?: string; validateBeforeSelect?: boolean};

export function SwapSelect({validateBeforeSelect = false, ...props}: SwapSelectProps) {
  // Unvalidated domain/icon controls need no verdict state, request queue or effects.
  return validateBeforeSelect ? <ValidatedSwapSelect {...props} /> : <BasicSwapSelect {...props} />;
}

function BasicSwapSelect({id, label, param, value, options, placeholder, hint, className}: Omit<SwapSelectProps, 'validateBeforeSelect'>) {
  const nav = useNav();
  return <Select id={id} data-verdict-status="ready" label={label} hint={hint} value={value} options={options} placeholder={placeholder} onChange={v => nav.set({[param]: v || null})} className={className} />;
}

function ValidatedSwapSelect({id, label, param, value, options, placeholder, hint, className}: Omit<SwapSelectProps, 'validateBeforeSelect'>) {
  const nav = useNav();
  const params = useSearchParams();
  const query = useMemo(() => studioOptionQuery(params.toString()), [params]);
  // Include all option metadata. Device-only changes keep the same validation scope.
  const optionSignature = useMemo(() => JSON.stringify(options), [options]);
  const scope = useMemo(() => JSON.stringify([param, query, optionSignature]), [param, query, optionSignature]);
  const visibleQueue = useMemo(() => param === 'palette' ? createVisibleOptionQueue() : null, [param, scope]);
  const sequence = useRef(0);
  const active = useRef(false);
  const [inFlight] = useState(() => new Map<string, Set<AbortController>>());
  const latestScope = useRef(scope);
  if (latestScope.current !== scope) {
    latestScope.current = scope;
    sequence.current++;
    active.current = false;
  }
  const [verdict, setVerdict] = useState<(ReturnType<typeof pendingOptionVerdict> & {scope: string}) | null>(null);
  const epoch = sequence.current;
  // Derive pending state synchronously; do not schedule a second render just
  // to copy the same pending options into state. Epoch prevents A→B→A reuse.
  const currentVerdict = useMemo(() => optionVerdictForScope(verdict, options, scope, epoch), [verdict, options, scope, epoch]);
  // Abort network work for a superseded selection or unmounted control. The
  // sequence checks below still protect against a response already in flight.
  useEffect(() => () => {
    const controllers = inFlight.get(scope);
    controllers?.forEach(controller => controller.abort());
    inFlight.delete(scope);
  }, [scope, inFlight]);
  const requestVerdicts = useCallback(async (values: string[]) => {
    const controller = new AbortController();
    const controllers = inFlight.get(scope) ?? new Set<AbortController>();
    controllers.add(controller);
    inFlight.set(scope, controllers);
    try {
      const response = await fetch('/api/studio/option-availability', {
        method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({query, param, values}), signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Core 판정 요청 실패 (${response.status})`);
      const result = await response.json() as {results?: {value: string; ok: boolean; reason?: string}[]};
      return result.results ?? null;
    } finally {
      controllers.delete(controller);
      if (!controllers.size && inFlight.get(scope) === controllers) inFlight.delete(scope);
    }
  }, [scope, query, param, inFlight]);
  const defaultFailure = 'Core 판정에 실패했습니다. 다시 열어 재시도하세요.';
  const validate = async () => {
    if (currentVerdict.status === 'ready' || active.current) return;
    const current = ++sequence.current;
    active.current = true;
    const pending = {...pendingOptionVerdict(options, current), scope};
    setVerdict(pending);
    try {
      const values = options.filter(option => option.value && !option.immutable).map(option => option.value);
      const results: {value: string; ok: boolean; reason?: string}[] = [];
      for (const batch of splitOptionBatches(values)) {
        if (sequence.current !== current || latestScope.current !== scope) return;
        const result = await requestVerdicts(batch);
        if (!completeOptionBatch(batch, result)) throw new Error(defaultFailure);
        results.push(...result!);
      }
      setVerdict(previous => sequence.current === current && latestScope.current === scope && previous?.scope === scope ? {...settleOptionVerdict(previous, current, results), scope} : previous);
    } catch (error) {
      const message = error instanceof Error ? error.message : defaultFailure;
      setVerdict(previous => sequence.current === current && latestScope.current === scope && previous?.scope === scope ? {...settleOptionVerdict(previous, current, null, message), scope} : previous);
    } finally {
      if (sequence.current === current) active.current = false;
    }
  };
  const mutable = useMemo(() => new Set(visibleQueue ? options.filter(option => option.value && !option.immutable).map(option => option.value) : []), [options, visibleQueue]);
  const validateVisible = useCallback((values: string[]) => {
    const epoch = sequence.current;
    void visibleQueue?.show(values.filter(value => mutable.has(value)), async (batch: string[]) => {
      if (sequence.current !== epoch) return false;
      const update = (fn: (state: NonNullable<typeof currentVerdict>) => NonNullable<typeof currentVerdict>) => {
        setVerdict(previous => sequence.current === epoch && latestScope.current === scope ? fn(optionVerdictForScope(previous, options, scope, epoch)) : previous);
      };
      update(state => ({...state, status: 'checking'}));
      try {
        const results = await requestVerdicts(batch);
        update(state => settleVisibleOptionVerdict(state, batch, results));
        return completeOptionBatch(batch, results);
      } catch (error) {
        update(state => settleVisibleOptionVerdict(state, batch, null, error instanceof Error ? error.message : defaultFailure));
        return false;
      }
    });
  }, [visibleQueue, mutable, options, scope, requestVerdicts]);
  const selectedOptions = currentVerdict.options;
  const statusHint = currentVerdict.status === 'checking' || (currentVerdict?.status === 'pending' && currentVerdict.sequence > 0)
    ? '현재 선택 조합으로 Core가 선택지를 확인하고 있습니다.'
    : currentVerdict?.status === 'failed' ? 'Core 판정을 완료하지 못했습니다. 목록을 다시 열어 재시도하세요.' : hint;
  return <Select id={id} data-verdict-status={currentVerdict?.status ?? 'ready'} label={label} hint={statusHint} value={value} options={selectedOptions} placeholder={placeholder} onOpen={visibleQueue ? visibleQueue.reopen : validate} onOptionsInView={visibleQueue ? validateVisible : undefined} onChange={v => nav.set({[param]: v || null})} className={className} />;
}

