'use client';
import {useEffect, useRef, useState} from 'react';
import {Button, Input, Select, Textarea} from '@/ui';
import {CHART_DATA_LIMIT, CHART_LIST_LIMIT, MAX_STUDIO_CHARTS, chartListInput, type ChartDraft, type ChartState} from './assemble-state';
import {chartEditorValues, patchChartEditorValue} from './chart-editor.mjs';
import {useNav} from './use-assemble-nav';
import styles from './platform.module.css';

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
  const {chartPreset, chartData, chartList} = state;
  const [entries, setEntries] = useState<ChartDraft[]>(() => chartListInput(state).entries);
  const [error, setError] = useState<string | null>(null);
  const source = useRef({chartPreset, chartData, chartList});
  useEffect(() => {
    const old = source.current;
    if (old.chartPreset === chartPreset && old.chartData === chartData && old.chartList === chartList) return;
    source.current = {chartPreset, chartData, chartList};
    setEntries(chartListInput(source.current).entries);
    setError(null);
  }, [chartPreset, chartData, chartList]);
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
