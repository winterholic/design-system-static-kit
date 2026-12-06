'use client';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {useEffect, useMemo, useRef, useState} from 'react';
import {Button, Input, Select, Textarea, type SelectOption} from '@/ui';
import {CONTENT_FIELDS, CHART_DATA_LIMIT, CHART_LIST_LIMIT, MAX_STUDIO_CHARTS, chartListInput, type ChartDraft, type ChartState} from './assemble-state';
import {chartEditorValues, patchChartEditorValue} from './chart-editor.mjs';
import styles from './platform.module.css';
import {studioOptionQuery} from './studio-device-state.mjs';
import {completeOptionBatch, splitOptionBatches, createVisibleOptionQueue, optionVerdictForScope, pendingOptionVerdict, settleOptionVerdict, settleVisibleOptionVerdict} from './studio-option-verdict.mjs';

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
  const query = studioOptionQuery(params.toString());
  const scope = useMemo(() => JSON.stringify({query, options: options.map(option => [option.value, option.label, option.disabled, option.reason, option.immutable])}), [query, options]);
  const visibleQueue = useMemo(() => validateBeforeSelect && param === 'palette' ? createVisibleOptionQueue() : null, [validateBeforeSelect, param, scope]);
  const sequence = useRef(0);
  const active = useRef(false);
  const inFlight = useRef(new Map<string, Set<AbortController>>());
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
  // Abort network work for a superseded selection or unmounted control. The
  // sequence checks below still protect against a response already in flight.
  useEffect(() => () => {
    const controllers = inFlight.current.get(scope);
    controllers?.forEach(controller => controller.abort());
    inFlight.current.delete(scope);
  }, [scope]);
  const requestVerdicts = async (values: string[]) => {
    const controller = new AbortController();
    const controllers = inFlight.current.get(scope) ?? new Set<AbortController>();
    controllers.add(controller);
    inFlight.current.set(scope, controllers);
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
      if (!controllers.size && inFlight.current.get(scope) === controllers) inFlight.current.delete(scope);
    }
  };
  const defaultFailure = 'Core 판정에 실패했습니다. 다시 열어 재시도하세요.';
  const validate = async () => {
    if (!validateBeforeSelect || currentVerdict?.status === 'ready' || active.current) return;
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
  return <Select id={id} data-verdict-status={currentVerdict?.status ?? 'ready'} label={label} hint={statusHint} value={value} options={selectedOptions} placeholder={placeholder} onOpen={visibleQueue ? visibleQueue.reopen : validate} onOptionsInView={visibleQueue ? validateVisible : undefined} onChange={v => nav.set({[param]: v || null})} className={className} />;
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
const dataObject = (raw: string): Record<string, unknown> | null => {
  try { const value = raw.trim() ? JSON.parse(raw) : {}; return value && typeof value === 'object' && !Array.isArray(value) ? value : null; }
  catch { return null; }
};
const objectRecord = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value));

function ChartFields({entry, sample, index, onChange}: {entry: ChartDraft; sample: string; index: number; onChange: (data: string) => void}) {
  const current = chartEditorValues(entry.data, sample);
  if (!current) return null;
  const patch = (key: string, value: unknown) => {
    const next = patchChartEditorValue(entry.data, key, value);
    if (next !== null) onChange(next);
  };
  const categories = Array.isArray(current.categories) && current.categories.every(v => typeof v === 'string') ? current.categories as string[] : null;
  const series = Array.isArray(current.series) ? current.series : [];
  const ordinary = series.length > 0 && series.every((item: unknown) => objectRecord(item) && Array.isArray(item.values) && item.values.every((v: unknown) => typeof v === 'number' || v === null));
  const fieldId = (key: string) => `studio-chart-${index}-${key}`;
  return <>
    {(['title', 'caption', 'unit'] as const).map(key => <Input key={key} id={fieldId(key)} label={{title: '제목', caption: '설명', unit: '단위'}[key]} value={typeof current[key] === 'string' ? current[key] as string : ''} onChange={e => patch(key, e.target.value)} />)}
    {categories?.map((category, i) => <Input key={i} id={fieldId('category-' + i)} label={`범주 ${i + 1}`} value={category} onChange={e => patch('categories', categories.map((v, j) => j === i ? e.target.value : v))} />)}
    {ordinary ? series.map((item, si) => {
      const values = item.values as (number | null)[];
      const edit = (change: Record<string, unknown>) => patch('series', series.map((v, j) => j === si ? {...v, ...change} : v));
      return <div key={si} className={styles.form}>
        <Input id={fieldId('series-' + si)} label={`계열 ${si + 1} 이름`} value={typeof item.name === 'string' ? item.name : ''} onChange={e => edit({name: e.target.value})} />
        {values.map((value, vi) => <Input key={vi} id={fieldId(`series-${si}-value-${vi}`)} label={`${typeof item.name === 'string' ? item.name : '계열'} · ${categories?.[vi] ?? vi + 1}`} type="number" step="any" value={value ?? ''} onChange={e => edit({values: values.map((v, j) => j === vi ? (e.target.value === '' || !Number.isFinite(e.target.valueAsNumber) ? null : e.target.valueAsNumber) : v)})} />)}
      </div>;
    }) : <p className="note">좌표·캔들·분포 등 구조화된 계열은 아래 JSON에서 수정하세요.</p>}
  </>;
}

export function AssembleChartForm({state, options}: {state: ChartState; options: StudioChartOption[]}) {
  const nav = useNav();
  const initial = chartListInput(state);
  const [entries, setEntries] = useState<ChartDraft[]>(initial.entries);
  const [error, setError] = useState<string | null>(null);
  const {chartPreset, chartData, chartList} = state;
  useEffect(() => {setEntries(chartListInput({chartPreset, chartData, chartList}).entries); setError(null);}, [chartPreset, chartData, chartList]);
  const sample = (preset: string) => options.find(option => option.value === preset)?.sample ?? '';
  const update = (index: number, patch: Partial<ChartDraft>) => {setEntries(items => items.map((item, i) => i === index ? {...item, ...patch} : item)); setError(null);};
  const reset = () => {setEntries([]); setError(null); nav.set({chart: null, chartData: null, charts: null}, 'replace');};
  const apply = () => {
    if (!entries.length) {reset(); return;}
    const compact = entries.map(entry => {
      const data = dataObject(entry.data);
      return {...entry, data: data ? JSON.stringify(data) : entry.data};
    });
    const encoded = JSON.stringify(compact);
    const checked = chartListInput({chartList: encoded});
    if (checked.error) {setError(checked.error); return;}
    setError(null);
    nav.set({chart: null, chartData: null, charts: encoded}, 'replace');
  };
  return <form className={styles.form} aria-label="차트 편집" onSubmit={e => {e.preventDefault(); apply();}}>
    <h3>차트 편집 · {entries.length}/{MAX_STUDIO_CHARTS}</h3>
    {entries.map((entry, i) => <div key={i} className={styles.form}>
      <h4>차트 {i + 1}</h4>
      <Select id={`studio-chart-preset-${i}`} label="차트 유형" value={entry.preset} options={options} onChange={preset => update(i, {preset, data: sample(preset)})} />
      <ChartFields entry={entry} sample={sample(entry.preset)} index={i} onChange={data => update(i, {data})} />
      <details><summary>고급 데이터 및 옵션 (JSON)</summary><Textarea id={`studio-chart-data-${i}`} label="차트 JSON" mono rows={10} value={entry.data} hint={`차트별 최대 ${CHART_DATA_LIMIT}자, 전체 최대 ${CHART_LIST_LIMIT}자. Core가 데이터 형태를 검증합니다.`} onChange={e => update(i, {data: e.target.value})} /></details>
      <div className={styles.formRow}><Button type="button" size="sm" onClick={() => {setEntries(items => items.filter((_, j) => j !== i)); setError(null);}}>차트 삭제</Button><Button type="button" size="sm" onClick={() => update(i, {data: sample(entry.preset)})}>예제 데이터 복원</Button></div>
    </div>)}
    {error ? <p role="alert" className="note">{error}</p> : null}
    <div className={styles.formRow}>
      <Button type="button" size="sm" disabled={entries.length >= MAX_STUDIO_CHARTS || !options.length} onClick={() => {const preset = options[0]?.value; if (preset) setEntries(items => items.length < MAX_STUDIO_CHARTS ? [...items, {preset, data: sample(preset)}] : items);}}>차트 추가</Button>
      <Button type="submit" variant="primary" size="sm">차트 적용</Button><Button type="button" size="sm" onClick={reset}>기본 차트로 되돌리기</Button>
    </div>
  </form>;
}
