'use client';
import {useState} from 'react';
import {Button, Input} from '@/ui';
import {CONTENT_FIELDS} from './assemble-state';
import {useNav} from './use-assemble-nav';
import styles from './platform.module.css';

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

