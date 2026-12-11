'use client';
import {useState} from 'react';
import {Button} from '@/ui';
import styles from './platform.module.css';

/** Use the actual current URL, including device changes and structured query fields.
 * Clipboard failure exposes the same URL for manual copying. No storage or navigation. */
export function AssemblyShare(){
  const [message,setMessage]=useState('');
  const [manual,setManual]=useState('');
  async function copy(){
    const href=window.location.href;
    try{await navigator.clipboard.writeText(href);setManual('');setMessage('현재 조립 링크를 복사했습니다.');}
    catch{setManual(href);setMessage('자동 복사를 사용할 수 없습니다. 아래 링크를 복사하세요.');}
  }
  return <div className={styles.assemblyShare}>
    <Button size="sm" onClick={copy}>현재 조립 링크 복사</Button>
    {message?<span role="status" className={styles.meta}>{message}</span>:null}
    {manual?<input aria-label="현재 조립 링크" readOnly value={manual} onFocus={event=>event.currentTarget.select()}/>:null}
  </div>;
}
