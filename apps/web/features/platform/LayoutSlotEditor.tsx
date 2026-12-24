'use client';
import {useEffect,useRef,useState} from 'react';
import styles from './platform.module.css';
import {replaceLayoutPurpose} from './layout-draft-state.mjs';
type Fill={slot:string;purpose:string;variant?:Record<string,unknown>;props?:Record<string,unknown>;content?:Record<string,unknown>};
type Blueprint={schema:'dsk-layout-specimen/1';layout:string;density:string;mode:string;fills:Fill[]};
type Slot={name:string;label:string;min:number;max:number;options:{id:string;label:string}[]};
type Files=Record<string,string>;
type Props={initialFiles:Files;slots:Slot[];renderUrl:string;device:number;title:string};
const parse=(value:string):Blueprint|null=>{try{const x=JSON.parse(value);return x?.schema==='dsk-layout-specimen/1'&&Array.isArray(x.fills)&&x.fills.every((f:unknown)=>f&&typeof f==='object'&&typeof (f as Fill).slot==='string'&&typeof (f as Fill).purpose==='string')?x:null;}catch{return null;}};
export function LayoutSlotEditor({initialFiles,slots,renderUrl,device,title}:Props){
 const [width,setWidth]=useState(device),[importError,setImportError]=useState('');
 const revision=useRef(0);
 const [applied,setApplied]=useState(initialFiles),[draft,setDraft]=useState(initialFiles['blueprint.json']),[pending,setPending]=useState(false),[error,setError]=useState(''),[edited,setEdited]=useState(false);
 const active=useRef<AbortController|null>(null);
 const urls=useRef(new Set<string>());
 useEffect(()=>()=>{revision.current++;active.current?.abort();for(const url of urls.current)URL.revokeObjectURL(url);urls.current.clear();},[]);
 const current=parse(draft),base=parse(initialFiles['blueprint.json']);
 const dirty=!current||JSON.stringify(current)!==JSON.stringify(parse(applied['blueprint.json']));
 function updateDraft(raw:string){revision.current++;setDraft(raw);setError('');setImportError('');}
 async function importDraft(file:File){
  const ticket=++revision.current;setImportError('');
  if(file.size>48*1024){setImportError('견본 JSON은 48 KiB 이하여야 합니다.');return;}
  try{const raw=await file.text();if(ticket!==revision.current||active.current)return;
   const b=parse(raw);if(!b||!base||b.layout!==base.layout||b.mode!==base.mode||b.density!==base.density){setImportError('현재 레이아웃·밀도·모드의 견본 JSON을 선택하세요.');return;}
   updateDraft(raw);
  }catch{if(ticket===revision.current)setImportError('견본 파일을 읽을 수 없습니다.');}
 }
 function change(fills:Fill[]){if(current){updateDraft(JSON.stringify({...current,fills},null,2)+'\n');}}
 function replace(i:number,purpose:string){if(current){const fills=replaceLayoutPurpose(current.fills,i,purpose);if(fills!==current.fills)change(fills);}}
 function move(i:number,j:number){if(!current)return;const fills=[...current.fills];[fills[i],fills[j]]=[fills[j],fills[i]];change(fills);}
 async function apply(){
  if(active.current)return;
  revision.current++;setError('');setImportError('');
  if(!current||!base||current.layout!==base.layout||current.mode!==base.mode||current.density!==base.density){setError('현재 레이아웃·밀도·모드와 동일한 견본 JSON을 사용하세요.');return;}
  const body=JSON.stringify(current);
  if(new TextEncoder().encode(body).length>48*1024){setError('견본 JSON이 너무 큽니다.');return;}
  const controller=new AbortController();active.current=controller;setPending(true);
  try{
   const res=await fetch('/api/studio/layout-edit',{method:'POST',headers:{'content-type':'application/json'},body,cache:'no-store',signal:controller.signal});
   const r=await res.json();
   if(!res.ok||!r.ok)throw Error(r.reason??r.errors?.map((e:{message:string})=>e.message).join(' · ')??'Core 조립 실패');
   const f=r.files as Files,b=parse(f?.['blueprint.json']);
   if(!b||b.layout!==base.layout||b.mode!==base.mode||b.density!==base.density||!f['index.html']||!f['manifest.json'])throw Error('조립 응답 불일치');
   if(!controller.signal.aborted){setApplied(f);setDraft(f['blueprint.json']);setEdited(true);}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'조립 실패');}
  finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setPending(false);}}
 }
 function download(part:'index.html'|'bundle'|'blueprint.json'){
  if(dirty||pending||error)return;
  const content=part==='bundle'?JSON.stringify({files:applied},null,2)+'\n':applied[part];
  const url=URL.createObjectURL(new Blob([content],{type:part==='index.html'?'text/html;charset=utf-8':'application/json'}));
  urls.current.add(url);const a=document.createElement('a');a.href=url;a.download=part==='bundle'?'layout-files.json':part;a.click();
  window.setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},1000);
 }
 return <div data-testid="layout-slot-editor">
  <div aria-label="편집 내용 유지 화면 폭" style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>{[320,390,768,1280].map(w=><button key={w} type="button" aria-pressed={width===w} onClick={()=>setWidth(w)}>{w}px</button>)}</div>
  <div style={{maxWidth:'100%',overflowX:'auto'}}><iframe title={title+' 실제 레이아웃'} sandbox="" {...(edited?{srcDoc:applied['index.html']}:{src:renderUrl})} width={width} height={width===320?680:width===390?844:width===768?1024:800} style={{display:'block',border:'1px solid var(--kit-border, #888)'}}/></div>
  <p className={styles.meta}>{dirty?'미적용 변경이 있습니다. 위에는 마지막 성공 출력이 표시됩니다.':'검증된 현재 슬롯 출력입니다.'} 넓은 화면은 내부 가로 스크롤로 확인합니다.</p>
  {!edited?<a data-testid="layout-studio-html" href={renderUrl} target="_blank" rel="noreferrer">기준 HTML 열기</a>:null}
  <form onSubmit={e=>{e.preventDefault();void apply();}}>
   <fieldset disabled={pending} style={{minWidth:0}}>
    <legend>슬롯 편집</legend>
    {current&&slots.map(slot=>{
     const entries=current.fills.map((f,i)=>({f,i})).filter(({f})=>f.slot===slot.name);
     return <section key={slot.name} data-testid={'layout-edit-slot-'+slot.name}>
      <h4>{slot.label} ({entries.length}/{slot.max})</h4><p className={styles.meta}>최소 {slot.min}개 · 변경한 재료는 등록 예시를 사용합니다.</p>
      {entries.map(({f,i},n)=><div key={i} style={{marginBlock:'8px'}}>
       <label>{slot.label} {n+1}<select aria-label={slot.name+' 재료 '+(n+1)} value={f.purpose} onChange={e=>replace(i,e.target.value)}>{!slot.options.some(o=>o.id===f.purpose)?<option value={f.purpose}>{f.purpose}</option>:null}{slot.options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
       <div><button type="button" disabled={n===0} onClick={()=>move(i,entries[n-1].i)} aria-label={slot.name+' '+(n+1)+' 위로'}>위로</button> <button type="button" disabled={n===entries.length-1} onClick={()=>move(i,entries[n+1].i)} aria-label={slot.name+' '+(n+1)+' 아래로'}>아래로</button> <button type="button" disabled={entries.length<=slot.min} onClick={()=>change(current.fills.filter((_,j)=>j!==i))} aria-label={slot.name+' '+(n+1)+' 제거'}>제거</button></div>
      </div>)}
      <button type="button" disabled={entries.length>=slot.max||!slot.options.length||current.fills.length>=48} onClick={()=>change([...current.fills,{slot:slot.name,purpose:entries[0]?.f.purpose??slot.options[0].id}])}>항목 추가</button>
     </section>;
    })}
    <details><summary>고급: 견본 JSON / 콘텐츠 편집</summary><label htmlFor="layout-edit-json">슬롯 JSON</label><textarea id="layout-edit-json" value={draft} onChange={e=>updateDraft(e.target.value)} rows={12} style={{width:'100%',boxSizing:'border-box',fontFamily:'monospace'}}/></details>
    <label>견본 JSON 가져오기<input type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void importDraft(f);}}/></label>
    {importError?<p role="alert" data-testid="layout-import-error">{importError}</p>:null}
    <p><button type="submit" disabled={!dirty||pending}>{pending?'검증 중':'슬롯 조립 적용'}</button> <button type="button" onClick={()=>{updateDraft(applied['blueprint.json']);}} disabled={!dirty}>미적용 변경 취소</button> <button type="button" onClick={()=>{updateDraft(initialFiles['blueprint.json']);}}>등록 견본 복원</button></p>
   </fieldset>
  </form>
  {error?<p role="alert" data-testid="layout-edit-error">{error}</p>:null}
  <p><button data-testid="layout-edit-export-html" disabled={dirty||pending||Boolean(error)} onClick={()=>download('index.html')}>현재 HTML 다운로드</button> <button data-testid="layout-edit-export-bundle" disabled={dirty||pending||Boolean(error)} onClick={()=>download('bundle')}>현재 파일 묶음 다운로드</button> <button disabled={dirty||pending||Boolean(error)} onClick={()=>download('blueprint.json')}>현재 견본 JSON 다운로드</button></p>
  <p className={styles.meta}>위 편집기 화면 폭 버튼은 편집 상태를 유지합니다. 밀도·모드·레이아웃 또는 기준 화면 폭 링크로 이동하면 등록 견본을 다시 엽니다. 변경한 견본은 먼저 파일로 저장하세요.</p>
 </div>;
}
