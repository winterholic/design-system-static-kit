'use client';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {useEffect, useMemo, useRef, useState} from 'react';
import {Button, Input, Select, Textarea, type SelectOption} from '@/ui';
import {CONTENT_FIELDS, CHART_DATA_LIMIT, chartInput} from './assemble-state';
import styles from './platform.module.css';
import {completeOptionBatch, createVisibleOptionQueue, optionVerdictForScope, pendingOptionVerdict, settleOptionVerdict, settleVisibleOptionVerdict} from './studio-option-verdict.mjs';

/** 조립 흐름의 컨트롤. 상태는 모두 주소 쿼리에 있고, 재료 교체는 push 라서 뒤로 가기가 직전 선택으로 되돌린다. */
function useNav() {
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

export function SwapSelect({id, label, param, value, options, placeholder, hint, className, validateBeforeSelect = false}: {id: string; label: string; param: string; value: string; options: SelectOption[]; placeholder?: string; hint?: string; className?: string; validateBeforeSelect?: boolean}) {
  const nav = useNav();
  const params = useSearchParams();
  const query = params.toString();
  const scope = JSON.stringify({query, options: options.map(option => [option.value, option.label, option.disabled, option.reason, option.immutable])});
  const visibleQueue = useMemo(() => validateBeforeSelect && param === 'palette' ? createVisibleOptionQueue() : null, [validateBeforeSelect, param, scope]);
  const sequence = useRef(0);
  const active = useRef(false);
  const latestScope = useRef(scope);
  if (latestScope.current !== scope) {
    latestScope.current = scope;
    sequence.current++;
    active.current = false;
  }
  const [verdict, setVerdict] = useState(() => validateBeforeSelect ? {...pendingOptionVerdict(options, 0), scope} : null);
  const currentVerdict = validateBeforeSelect ? optionVerdictForScope(verdict, options, scope, sequence.current) : null;
  useEffect(() => {
    if (validateBeforeSelect) {
      setVerdict(previous => previous?.scope === scope ? previous : {...pendingOptionVerdict(options, sequence.current), scope});
    }
  }, [validateBeforeSelect, scope]);
  const requestVerdicts = async (values: string[]) => {
    const response = await fetch('/api/studio/option-availability', {
      method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({query, param, values}),
    });
    if (!response.ok) throw new Error(`Core 판정 요청 실패 (${response.status})`);
    const result = await response.json() as {results?: {value: string; ok: boolean; reason?: string}[]};
    return result.results ?? null;
  };
  const defaultFailure = 'Core 판정에 실패했습니다. 다시 열어 재시도하세요.';
  const validate = async () => {
    if (!validateBeforeSelect || currentVerdict?.status === 'ready' || active.current) return;
    const current = ++sequence.current;
    active.current = true;
    const pending = {...pendingOptionVerdict(options, current), scope};
    setVerdict(pending);
    try {
      const results = await requestVerdicts(options.filter(option => option.value).map(option => option.value));
      setVerdict(previous => previous?.scope === scope ? {...settleOptionVerdict(previous, current, results), scope} : previous);
    } catch (error) {
      const message = error instanceof Error ? error.message : defaultFailure;
      setVerdict(previous => previous?.scope === scope ? {...settleOptionVerdict(previous, current, null, message), scope} : previous);
    } finally {
      if (sequence.current === current) active.current = false;
    }
  };
  const validateVisible = (values: string[]) => {
    const epoch = sequence.current;
    const mutable = new Set(options.filter(option => option.value && !option.immutable).map(option => option.value));
    void visibleQueue?.show(values.filter(value => mutable.has(value)), async (batch: string[]) => {
      if (sequence.current !== epoch) return false;
      const update = (fn: (state: NonNullable<typeof currentVerdict>) => NonNullable<typeof currentVerdict>) => {
        setVerdict(previous => sequence.current === epoch ? fn(optionVerdictForScope(previous, options, scope, epoch)) : previous);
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
  };
  const selectedOptions = validateBeforeSelect && currentVerdict ? currentVerdict.options : options;
  const statusHint = currentVerdict?.status === 'checking' || (currentVerdict?.status === 'pending' && currentVerdict.sequence > 0)
    ? '현재 선택 조합으로 Core가 선택지를 확인하고 있습니다.'
    : currentVerdict?.status === 'failed' ? 'Core 판정을 완료하지 못했습니다. 목록을 다시 열어 재시도하세요.' : hint;
  return <Select id={id} label={label} hint={statusHint} value={value} options={selectedOptions} placeholder={placeholder} onOpen={visibleQueue ? visibleQueue.reopen : validate} onOptionsInView={visibleQueue ? validateVisible : undefined} onChange={v => nav.set({[param]: v || null})} className={className} />;
}

export function BackButton() {
  const nav = useNav();
  return <Button size="sm" onClick={nav.back} data-testid="undo-step">이전 선택으로</Button>;
}

/** 콘텐츠 수정. 적용하면 주소의 c_* 쿼리가 바뀌고 미리보기가 같은 요청으로 다시 조립된다. */
export function AssembleContentForm({values}: {values: Record<string, string>}) {
  const nav = useNav();
  const [draft, setDraft] = useState(values);
  const apply = () => nav.set(Object.fromEntries(CONTENT_FIELDS.map(([f]) => [`c_${f}`, draft[f] ? draft[f] : null])), 'replace');
  return (
    <form className={styles.form} onSubmit={e => { e.preventDefault(); apply(); }} aria-label="콘텐츠 수정">
      {CONTENT_FIELDS.map(([f, label]) => <Input key={f} id={`ac-${f}`} label={label} value={draft[f] ?? ''} onChange={e => setDraft(d => ({...d, [f]: e.target.value}))} />)}
      <div className={styles.formRow}><Button type="submit" variant="primary" size="sm">콘텐츠 적용</Button></div>
    </form>
  );
}

export type StudioChartOption = {value: string; label: string; sample: string};
export function AssembleChartForm({preset, data, options}: {preset?: string | null; data?: string | null; options: StudioChartOption[]}) {
  const nav = useNav();
  const [selected, setSelected] = useState(preset ?? '');
  const [draft, setDraft] = useState(data ?? '');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setSelected(preset ?? ''); setDraft(data ?? ''); setError(null); }, [preset, data]);
  const apply = () => {
    if (!selected) { nav.set({chart: null, chartData: null}, 'replace'); return; }
    const checked = chartInput({chartPreset: selected, chartData: draft});
    if (checked.error) { setError(checked.error); return; }
    const compact = draft.trim() ? JSON.stringify(JSON.parse(draft)) : null;
    setError(null);
    nav.set({chart: selected, chartData: compact}, 'replace');
  };
  return <form className={styles.form} aria-label="차트 편집" onSubmit={e => {e.preventDefault(); apply();}}>
    <h3>차트 프리셋</h3>
    <Select id="studio-chart-preset" label="차트 유형" value={selected} options={options} placeholder="기본 차트 유지" onChange={value => {setSelected(value); setDraft(options.find(option => option.value === value)?.sample ?? ''); setError(null);}} />
    {selected ? <Textarea id="studio-chart-data" label="차트 데이터 및 옵션 (JSON)" mono rows={10} value={draft} hint={`최대 ${CHART_DATA_LIMIT}자. 빈 값은 프리셋 기본값을 사용합니다. 형태별 데이터 검증은 Core에서 수행합니다.`} error={error ?? undefined} onChange={e => {setDraft(e.target.value); setError(null);}} /> : null}
    <div className={styles.formRow}><Button type="submit" variant="primary" size="sm">차트 적용</Button><Button type="button" size="sm" onClick={() => {setSelected(''); setDraft(''); setError(null); nav.set({chart: null, chartData: null}, 'replace');}}>기본 차트로 되돌리기</Button></div>
  </form>;
}
