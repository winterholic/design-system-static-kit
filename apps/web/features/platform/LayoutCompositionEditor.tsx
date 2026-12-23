'use client';
import {useEffect,useRef,useState} from 'react';
import styles from './platform.module.css';
type Fill={slot:string;purpose:string;variant?:Record<string,unknown>;props?:Record<string,unknown>;content?:Record<string,unknown>};
type Blueprint={schema:'dsk-layout-specimen/1';layout:string;density:string;mode:string;fills:Fill[]};
type Value={blueprint:Blueprint;files:Record<string,string>};
type Choice={id:string;label:string;example:Omit<Fill,'slot'|'purpose'>};
type Slot={name:string;label:string;min:number;max:number;choices:Choice[]};
type Props={initial:Value;slots:Slot[];densities:string[]};
export function LayoutCompositionEditor({initial,slots,densities}:Props){
 const [applied,setApplied]=useState(initial),[draft,setDraft]=useState(()=>JSON.stringify(initial.blueprint,null,2)),[error,setError]=useState(''),[pending,setPending]=useState(false),[device,setDevice]=useState(390);
 const active=useRef<AbortController|null>(null),urls=useRef(new Set<string>());
 useEffect(()=>()=>{active.current?.abort();for(const u of urls.current)URL.revokeObjectURL(u);urls.current.clear();},[]);
 const dirty=draft!==JSON.stringify(applied.blueprint,null,2);
 let current:Blueprint|null=null;
 try{const b=JSON.parse(draft);if(b&&b.schema==='dsk-layout-specimen/1'&&b.layout===initial.blueprint.layout&&Array.isArray(b.fills)&&b.fills.every((f:Fill)=>f&&typeof f.slot==='string'&&typeof f.purpose==='string'))current=b;}catch{/* edit until valid */}
 function change(b:Blueprint){setDraft(JSON.stringify(b,null,2));setError('');}
 function updateFills(fills:Fill[]){if(current)change({...current,fills});}
 async function apply(){
  if(active.current)return;
  if(!current){setError('현재 레이아웃의 유효한 견본 JSON을 입력하세요.');return;}
  const submitted=JSON.stringify(current);
  if(new TextEncoder().encode(submitted).length>48*1024){setError('요청이 너무 큽니다.');return;}
  const controller=new AbortController();active.current=controller;setPending(true);setError('');
  try{
   const res=await fetch('/api/studio/layout-composition',{method:'POST',headers:{'content-type':'application/json'},body:submitted,signal:controller.signal,cache:'no-store'});
   const r=await res.json();
   if(!res.ok||!r.ok)throw Error(r.errors?.map((e:{path:string;message:string})=>e.path+': '+e.message).join(' · ')||'조립 실패 ('+res.status+')');
   const v=r.value as Value;
   if(JSON.stringify(v.blueprint)!==submitted&&JSON.stringify(v.blueprint.fills)!==JSON.stringify(current.fills))throw Error('요청과 조립 결과가 일치하지 않습니다.');
   if(v.blueprint.layout!==current.layout||v.blueprint.mode!==current.mode||v.blueprint.density!==current.density||typeof v.files['index.html']!=='string')throw Error('조립 결과가 일치하지 않습니다.');
   if(!controller.signal.aborted){setApplied(v);setDraft(JSON.stringify(v.blueprint,null,2));}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'조립 실패');}
  finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setPending(false);}}
 }
 function download(name:string){
  if(dirty||pending||error||!Object.hasOwn(applied.files,name))return;
  const url=URL.createObjectURL(new Blob([applied.files[name]],{type:name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.css')?'text/css;charset=utf-8':'application/json;charset=utf-8'}));
  urls.current.add(url);const a=document.createElement('a');a.href=url;a.download=name;a.click();window.setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},1000);
 }
 return <section data-testid="layout-composition-editor">
  <form onSubmit={e=>{e.preventDefault();void apply();}}>
  <fieldset disabled={pending}><legend>슬롯 구성</legend>
   {current?<><label>밀도<select aria-label="편집 밀도" value={current.density} onChange={e=>change({...current!,density:e.target.value})}>{densities.map(d=><option key={d}>{d}</option>)}</select></label>
   <label>모드<select aria-label="편집 모드" value={current.mode} onChange={e=>change({...current!,mode:e.target.value})}><option value="light">라이트</option><option value="dark">다크</option></select></label>
   {slots.map(slot=>{const entries=current!.fills.map((f,i)=>({f,i})).filter(({f})=>f.slot===slot.name);return <fieldset key={slot.name}><legend>{slot.label} ({entries.length}/{slot.min}–{slot.max})</legend>
    {entries.map(({f,i},j)=><div key={i}><label>{slot.label} {j+1}<select aria-label={slot.name+' '+(j+1)} value={f.purpose} onChange={e=>{const c=slot.choices.find(x=>x.id===e.target.value);if(c)updateFills(current!.fills.map((item,k)=>k===i?{slot:slot.name,purpose:c.id,...structuredClone(c.example)}:item));}}>
     {!slot.choices.some(c=>c.id===f.purpose)?<option value={f.purpose}>{f.purpose} (현재 입력)</option>:null}{slot.choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
     <button type="button" disabled={entries.length<=slot.min} onClick={()=>updateFills(current!.fills.filter((_,k)=>k!==i))}>삭제</button>
     <button type="button" aria-label={slot.name+' '+(j+1)+' 위로'} disabled={j===0} onClick={()=>{const list=[...current!.fills],other=entries[j-1].i;[list[i],list[other]]=[list[other],list[i]];updateFills(list);}}>위로</button>
    </div>)}
    <button type="button" disabled={entries.length>=slot.max||!slot.choices.length} aria-label={slot.name+' 추가'} onClick={()=>{const c=slot.choices[0];updateFills([...current!.fills,{slot:slot.name,purpose:c.id,...structuredClone(c.example)}]);}}>재료 추가</button>
   </fieldset>;})}</>:<p>유효한 JSON으로 돌아오면 슬롯 선택기를 사용할 수 있습니다.</p>}
   <label htmlFor="layout-draft">견본 JSON · 콘텐츠/변형/속성 편집 또는 재생 파일 붙여넣기</label>
   <textarea id="layout-draft" value={draft} rows={12} style={{width:'100%'}} onChange={e=>{setDraft(e.target.value);setError('');}}/>
   <button type="submit" disabled={!current||!dirty||pending}>Core 재조립</button>{' '}
   <button type="button" onClick={()=>change(applied.blueprint)}>적용 상태로 되돌리기</button>{' '}
   <button type="button" onClick={()=>change(initial.blueprint)}>기본 견본으로</button>
  </fieldset></form>
  {error?<p role="alert" data-testid="layout-composition-error">{error}</p>:null}
  <p role="status">{pending?'Core 검증 중':dirty?'미적용 수정 · 내보내기 잠김':'적용된 Core 출력'}</p>
  <h2 className="section-title">마지막 적용 미리보기</h2>
  <div className={styles.chips}><button type="button" aria-pressed={device===390} onClick={()=>setDevice(390)}>모바일 390</button><button type="button" aria-pressed={device===1280} onClick={()=>setDevice(1280)}>데스크톱 1280</button></div>
  <div style={{maxWidth:'100%',overflowX:'auto'}}><iframe title="조립 레이아웃" sandbox="" srcDoc={applied.files['index.html']} width={device} height={device===390?844:800} style={{display:'block'}}/></div>
  <h2 className="section-title">원본 파일 내보내기</h2>
  {Object.keys(applied.files).map(name=><button key={name} type="button" disabled={dirty||pending||Boolean(error)} onClick={()=>download(name)}>{name}</button>)}
 </section>;
}
