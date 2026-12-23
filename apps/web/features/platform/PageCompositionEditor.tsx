'use client';
import {useEffect,useRef,useState} from 'react';
import {appendPageComponent,pageCompositionDraft,PAGE_COMPOSITION_INCLUDE,MAX_PAGE_COMPOSITION_ITEMS} from './page-composition.mjs';
import type {AssembleRequest,Envelope,AssembleValue,Output} from './types';
import styles from './platform.module.css';
type Choice={id:string;label:string;slot:string;example:{variant:Record<string,string>;props:Record<string,unknown>;content:Record<string,unknown>}};
type Props={initialRequest:AssembleRequest;initialOutput:Output;choices:Choice[]};
const format=(v:unknown)=>JSON.stringify(v,null,2);
export function PageCompositionEditor({initialRequest,initialOutput,choices}:Props){
 const [applied,setApplied]=useState({request:initialRequest,output:initialOutput}),[draft,setDraft]=useState(()=>format(initialRequest)),[pending,setPending]=useState(false),[error,setError]=useState(''),[device,setDevice]=useState(390),[choiceIndex,setChoiceIndex]=useState('0');
 const active=useRef<AbortController|null>(null),urls=useRef(new Set<string>());
 useEffect(()=>()=>{active.current?.abort();for(const u of urls.current)URL.revokeObjectURL(u);urls.current.clear();},[]);
 const current=pageCompositionDraft(draft,initialRequest) as AssembleRequest|null;
 const dirty=draft!==format(applied.request);
 function change(next:AssembleRequest){setDraft(format(next));setError('');}
 function editComponents(next:NonNullable<AssembleRequest['components']>){if(current)change({...current,components:next});}
 function add(){const choice=choices[Number(choiceIndex)];if(!current||!choice)return;const next=appendPageComponent(current,choice);if(next)change(next);}
 async function apply(){
  if(active.current||!current||!dirty)return;
  const request=current,controller=new AbortController();active.current=controller;setPending(true);setError('');
  try{
   const res=await fetch('/api/v1/assemble',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...request,include:PAGE_COMPOSITION_INCLUDE}),signal:controller.signal,cache:'no-store'});
   const result=await res.json() as Envelope<AssembleValue>;
   if(!result.ok)throw Error(result.errors.map(e=>e.path+': '+e.message).join(' · '));
   const candidate=result.value.candidates[0],v=candidate?.value;
   if(!res.ok||result.value.candidates.length!==1||!candidate.quality.ok||!v?.blueprint||!v.standalone||typeof v.css!=='string'||!v.manifest)throw Error('Core 품질 검사 또는 출력 확인에 실패했습니다.');
   if(!controller.signal.aborted){setApplied({request,output:v});setDraft(format(request));}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'조립 실패');}
  finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setPending(false);}}
 }
 function download(name:string){
  if(dirty||pending||error)return;
  const v=applied.output;
  const files:Record<string,string>={'index.html':v.standalone,'styles.css':v.css,'blueprint.json':format(v.blueprint)+'\n','manifest.json':format(v.manifest)+'\n','tokens.json':format(v.tokens)+'\n','request.json':format(applied.request)+'\n'};
  if(!Object.hasOwn(files,name))return;
  const url=URL.createObjectURL(new Blob([files[name]],{type:name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.css')?'text/css;charset=utf-8':'application/json;charset=utf-8'}));
  urls.current.add(url);const a=document.createElement('a');a.href=url;a.download=name;a.click();window.setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},1000);
 }
 const items=current?.components??[];
 return <section data-testid="page-composition-editor">
  <h2 className="section-title">전체 페이지 구성</h2>
  <p>페이지 제목·본문·표·차트와 목적 재료를 함께 조립합니다. 아래 슬롯 후보는 시험 가능한 위치이며 호환 판정은 Core가 수행합니다.</p>
  <form onSubmit={e=>{e.preventDefault();void apply();}}>
   <fieldset disabled={pending} style={{minWidth:0}}>
    <legend>페이지 수정</legend>
    {current?<><label>색 모드 <select aria-label="페이지 색 모드" value={current.mode??'light'} onChange={e=>change({...current,mode:e.target.value as 'light'|'dark'})}><option value="light">라이트</option><option value="dark">다크</option></select></label>
    <h3>명시적 목적 재료 ({items.length}/{MAX_PAGE_COMPOSITION_ITEMS})</h3>
    <ol>{items.map((item,i)=><li key={i}><code>{item.purpose??item.base??'미지정'} · {item.slot??'자동'}</code>{' '}
     <button type="button" aria-label={'재료 '+(i+1)+' 위로'} disabled={i===0} onClick={()=>{const next=[...items];[next[i-1],next[i]]=[next[i],next[i-1]];editComponents(next);}}>위로</button>{' '}
     <button type="button" aria-label={'재료 '+(i+1)+' 제거'} onClick={()=>editComponents(items.filter((_,j)=>j!==i))}>제거</button>
    </li>)}</ol>
    <label htmlFor="page-composition-choice">추가할 목적 재료 및 슬롯</label>
    <select id="page-composition-choice" value={choiceIndex} onChange={e=>setChoiceIndex(e.target.value)}>{choices.map((c,i)=><option key={c.id+'|'+c.slot} value={i}>{c.label} · {c.slot}</option>)}</select>
    <button type="button" onClick={add} disabled={!choices.length||items.length>=MAX_PAGE_COMPOSITION_ITEMS}>재료 추가</button></>:<p>현재 페이지와 일치하는 유효한 요청 JSON을 입력하세요.</p>}
    <details open><summary>페이지 요청 JSON · 콘텐츠, 슬롯, 속성, 변형 및 재생</summary><label htmlFor="page-composition-json">조립 요청 JSON</label><textarea id="page-composition-json" rows={14} value={draft} style={{width:'100%',boxSizing:'border-box'}} onChange={e=>{setDraft(e.target.value);setError('');}}/></details>
    <button type="submit" disabled={!current||!dirty||pending}>전체 페이지 재조립</button>{' '}
    <button type="button" onClick={()=>change(applied.request)}>미적용 변경 취소</button>{' '}
    <button type="button" onClick={()=>change(initialRequest)}>기본 요청으로</button>
   </fieldset>
  </form>
  {error?<p role="alert" data-testid="page-composition-error">{error}</p>:null}
  <p role="status">{pending?'Core 검증 중':dirty?'미적용 변경 · 이전 승인 결과 표시':'현재 승인된 전체 페이지'}</p>
  <h2 className="section-title">실제 페이지 미리보기</h2>
  <div className={styles.chips}><button aria-pressed={device===390} onClick={()=>setDevice(390)}>모바일 390</button><button aria-pressed={device===1280} onClick={()=>setDevice(1280)}>데스크톱 1280</button></div>
  <div style={{maxWidth:'100%',overflowX:'auto'}}><iframe title="조립 전체 페이지" sandbox="" srcDoc={applied.output.standalone} width={device} height={device===390?844:800} style={{display:'block'}}/></div>
  <h2 className="section-title">검증 결과 내보내기</h2>
  {['index.html','styles.css','blueprint.json','manifest.json','tokens.json','request.json'].map(name=><button key={name} disabled={dirty||pending||Boolean(error)} onClick={()=>download(name)}>{name}</button>)}
 </section>;
}
