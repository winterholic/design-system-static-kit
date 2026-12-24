'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {appendPageComponent,pageCompositionDraft,pageCompositionDirty,filterPageCompositionChoices,PAGE_COMPOSITION_INCLUDE,MAX_PAGE_COMPOSITION_ITEMS,MAX_PAGE_COMPOSITION_BYTES} from './page-composition.mjs';
import type {AssembleRequest,Envelope,AssembleValue,Output} from './types';
import styles from './page-composition.module.css';
type Choice={id:string;label:string;slot:string;example:{variant:Record<string,string>;props:Record<string,unknown>;content:Record<string,unknown>}};
type Props={initialRequest:AssembleRequest;initialOutput:Output;choices:Choice[]};
const format=(v:unknown)=>JSON.stringify(v,null,2);
const devices=[{width:320,height:680,label:'소형 모바일 320'},{width:390,height:844,label:'모바일 390'},{width:768,height:1024,label:'태블릿 768'},{width:1280,height:800,label:'데스크톱 1280'}];
export function PageCompositionEditor({initialRequest,initialOutput,choices}:Props){
 const [applied,setApplied]=useState({request:initialRequest,output:initialOutput}),[draft,setDraft]=useState(()=>format(initialRequest)),[pending,setPending]=useState(false),[error,setError]=useState(''),[device,setDevice]=useState(390),[choiceIndex,setChoiceIndex]=useState('0');
 const [query,setQuery]=useState(''),[importError,setImportError]=useState('');
 const active=useRef<AbortController|null>(null),urls=useRef(new Set<string>()),revision=useRef(0);
 useEffect(()=>()=>{revision.current++;active.current?.abort();for(const u of urls.current)URL.revokeObjectURL(u);urls.current.clear();},[]);
 const current=useMemo(()=>pageCompositionDraft(draft,initialRequest) as AssembleRequest|null,[draft,initialRequest]);
 const dirty=useMemo(()=>pageCompositionDirty(draft,initialRequest,applied.request),[draft,initialRequest,applied.request]);
 const filtered=useMemo(()=>filterPageCompositionChoices(choices,query) as {choice:Choice;index:number}[],[choices,query]);
 const selected=filtered.find(x=>String(x.index)===choiceIndex)??filtered[0];
 function editRaw(raw:string){revision.current++;setDraft(raw);setError('');setImportError('');}
 function change(next:AssembleRequest){editRaw(format(next));}
 function editComponents(next:NonNullable<AssembleRequest['components']>){if(current)change({...current,components:next});}
 function move(i:number,delta:number){const next=[...(current?.components??[])],j=i+delta;if(j<0||j>=next.length)return;[next[i],next[j]]=[next[j],next[i]];editComponents(next);}
 function add(){if(!current||!selected)return;const next=appendPageComponent(current,selected.choice);if(next)change(next);}
 async function importRequest(file:File){
  const ticket=++revision.current;setImportError('');
  if(file.size>MAX_PAGE_COMPOSITION_BYTES){setImportError('요청 파일은 96 KiB 이하여야 합니다.');return;}
  try{
   const raw=await file.text();
   if(ticket!==revision.current||active.current)return;
   const value=pageCompositionDraft(raw,initialRequest) as AssembleRequest|null;
   if(!value){setImportError('현재 견본의 페이지 계약과 일치하는 요청 JSON이 아닙니다.');return;}
   change(value);
  }catch{if(ticket===revision.current)setImportError('요청 파일을 읽지 못했습니다.');}
 }
 async function apply(){
  if(active.current||!current||!dirty)return;
  revision.current++;
  const request=current,controller=new AbortController();active.current=controller;setPending(true);setError('');setImportError('');
  try{
   const res=await fetch('/api/v1/assemble',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...request,include:PAGE_COMPOSITION_INCLUDE}),signal:controller.signal,cache:'no-store'});
   const result=await res.json() as Envelope<AssembleValue>;
   if(!result.ok)throw Error(result.errors.map(e=>e.path+': '+e.message).join(' · '));
   const candidate=result.value.candidates[0],v=candidate?.value;
   if(!res.ok||result.value.candidates.length!==1||!candidate?.quality.ok||!v?.blueprint||!v.standalone||typeof v.css!=='string'||!v.manifest)throw Error('Core 품질 검사 또는 출력 확인에 실패했습니다.');
   if(!controller.signal.aborted){setApplied({request,output:v});setDraft(format(request));}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'조립 실패');}
  finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setPending(false);}}
 }
 function saveFile(name:string,content:string){
  const url=URL.createObjectURL(new Blob([content],{type:name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.css')?'text/css;charset=utf-8':'application/json;charset=utf-8'}));
  urls.current.add(url);const a=document.createElement('a');a.href=url;a.download=name;a.click();window.setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},1000);
 }
 function download(name:string){
  if(dirty||pending||error)return;
  const v=applied.output;
  const files:Record<string,string>={'index.html':v.standalone,'styles.css':v.css,'blueprint.json':format(v.blueprint)+'\n','manifest.json':format(v.manifest)+'\n','tokens.json':format(v.tokens)+'\n','request.json':format(applied.request)+'\n'};
  if(Object.hasOwn(files,name))saveFile(name,files[name]);
 }
 const items=current?.components??[],viewport=devices.find(d=>d.width===device)??devices[1];
 return <section className={styles.editor} data-testid="page-composition-editor">
  <h2 className="section-title">전체 페이지 구성</h2>
  <p>콘텐츠와 재료를 수정하고 Core 검증을 통과한 실제 페이지를 확인하세요. 슬롯 후보의 호환 여부는 Core에서 판정합니다.</p>
  <form onSubmit={e=>{e.preventDefault();void apply();}}>
   <fieldset disabled={pending} className={styles.fieldset}>
    <legend>페이지 수정</legend>
    <div className={styles.columns}>
     <div className={styles.controls}>
      {current?<><div className={styles.fields}>
       {typeof current.content?.title==='string'?<label>페이지 제목<input aria-label="페이지 제목" value={current.content.title} onChange={e=>change({...current,content:{...current.content,title:e.target.value}})}/></label>:null}
       <label>색 모드<select aria-label="페이지 색 모드" value={current.mode??'light'} onChange={e=>change({...current,mode:e.target.value as 'light'|'dark'})}><option value="light">라이트</option><option value="dark">다크</option></select></label>
      </div>
      <h3>명시적 목적 재료 ({items.length}/{MAX_PAGE_COMPOSITION_ITEMS})</h3>
      <ol className={styles.materials}>{items.map((item,i)=><li key={item.id??i}><code>{item.purpose??item.base??'미지정'} · {item.slot??'자동'}</code>
       <div className={styles.actions}>
        <button type="button" aria-label={'재료 '+(i+1)+' 위로'} disabled={i===0} onClick={()=>move(i,-1)}>위로</button>
        <button type="button" aria-label={'재료 '+(i+1)+' 아래로'} disabled={i===items.length-1} onClick={()=>move(i,1)}>아래로</button>
        <button type="button" aria-label={'재료 '+(i+1)+' 제거'} onClick={()=>editComponents(items.filter((_,j)=>j!==i))}>제거</button>
       </div>
      </li>)}</ol>
      <div className={styles.fields}>
       <label>재료 검색<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setChoiceIndex('');}} placeholder="재료 이름, ID, 슬롯"/></label>
       <label htmlFor="page-composition-choice">추가할 목적 재료 및 슬롯 ({filtered.length})</label>
       <select id="page-composition-choice" value={selected?String(selected.index):''} disabled={!selected} onChange={e=>setChoiceIndex(e.target.value)}>{!selected?<option value="">검색 결과 없음</option>:null}{filtered.map(({choice:c,index:i})=><option key={c.id+'|'+c.slot+'|'+i} value={i}>{c.label} · {c.slot}</option>)}</select>
       <button type="button" onClick={add} disabled={!selected||items.length>=MAX_PAGE_COMPOSITION_ITEMS}>재료 추가</button>
      </div></>:<p>현재 페이지와 일치하는 유효한 요청 JSON을 입력하세요.</p>}
     </div>
     <div className={styles.controls}>
      <details open><summary>페이지 요청 JSON · 고급 편집</summary>
       <label htmlFor="page-composition-json">조립 요청 JSON</label>
       <textarea id="page-composition-json" rows={14} value={draft} onChange={e=>editRaw(e.target.value)} spellCheck={false}/>
      </details>
      <div className={styles.fields}>
       <label>요청 JSON 가져오기<input type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void importRequest(f);}}/></label>
       {importError?<p role="alert" data-testid="page-composition-import-error">{importError}</p>:null}
       <button type="button" disabled={!current} onClick={()=>{if(current)saveFile('request-draft.json',format(current)+'\n');}}>요청 초안 저장</button>
       <p className={styles.note}>초안 저장은 미검증 요청의 보관입니다. 승인된 출력은 아래에서 별도로 내려받습니다.</p>
      </div>
     </div>
    </div>
    <div className={styles.actions}>
     <button type="submit" className={styles.primary} disabled={!current||!dirty||pending}>전체 페이지 재조립</button>
     <button type="button" onClick={()=>change(applied.request)}>미적용 변경 취소</button>
     <button type="button" onClick={()=>change(initialRequest)}>기본 요청으로</button>
    </div>
   </fieldset>
  </form>
  {error?<p role="alert" className={styles.feedback} data-testid="page-composition-error">{error}</p>:null}
  <p className={styles.feedback} role="status">{pending?'Core 검증 중':dirty?'미적용 변경 · 이전 승인 결과 표시':'현재 승인된 전체 페이지'}</p>
  <h2 className="section-title">실제 페이지 미리보기</h2>
  <div className={styles.actions}>{devices.map(d=><button key={d.width} type="button" aria-pressed={device===d.width} onClick={()=>setDevice(d.width)}>{d.label}</button>)}</div>
  <div className={styles.preview}><iframe title="조립 전체 페이지" sandbox="" srcDoc={applied.output.standalone} width={viewport.width} height={viewport.height}/></div>
  <h2 className="section-title">검증 결과 내보내기</h2>
  <div className={styles.actions}>{['index.html','styles.css','blueprint.json','manifest.json','tokens.json','request.json'].map(name=><button key={name} disabled={dirty||pending||Boolean(error)} onClick={()=>download(name)}>{name}</button>)}</div>
 </section>;
}
