'use client';
import {useEffect,useRef,useState} from 'react';
import styles from './chart-studio.module.css';
type Files=Record<string,string>;
type Spec={schema:string;preset:string;density:string;data:Record<string,unknown>};
const parse=(raw:string):Spec|null=>{try{const b=JSON.parse(raw);return b?.schema==='dsk-chart-preset/1'&&typeof b.preset==='string'&&b.data&&typeof b.data==='object'&&!Array.isArray(b.data)?b:null;}catch{return null;}};
const pretty=(v:unknown)=>JSON.stringify(v,null,2)+'\n';
export function ChartDataEditor({initialFiles,preset}:{initialFiles:Files;preset:string}){
 const [approved,setApproved]=useState(initialFiles),[draft,setDraft]=useState(initialFiles['blueprint.json']),[error,setError]=useState(''),[pending,setPending]=useState(false),[width,setWidth]=useState(390);
 const active=useRef<AbortController|null>(null),urls=useRef(new Set<string>());
 useEffect(()=>()=>{active.current?.abort();for(const u of urls.current)URL.revokeObjectURL(u);urls.current.clear();},[]);
 const spec=parse(draft),dirty=!spec||JSON.stringify(spec)!==JSON.stringify(parse(approved['blueprint.json']));
 const valid=Boolean(spec&&spec.preset===preset);
 function change(raw:string){setDraft(raw);setError('');}
 async function apply(){
  if(active.current||!spec||!valid||!dirty)return;
  if(new TextEncoder().encode(draft).length>48*1024){setError('48 KiB 이내의 견본을 사용하세요.');return;}
  const controller=new AbortController();active.current=controller;setPending(true);setError('');
  try{
   const response=await fetch('/api/studio/chart-edit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(spec),cache:'no-store',signal:controller.signal});
   const result=await response.json();
   if(!response.ok||!result.ok)throw Error(result.reason??result.errors?.map((e:{message:string})=>e.message).join(' · ')??'Core 조립 실패');
   const files=result.files as Files;
   if(parse(files?.['blueprint.json'])?.preset!==preset||!files['index.html']||!files['tokens.css'])throw Error('응답 견본 불일치');
   if(!controller.signal.aborted){setApproved(files);setDraft(files['blueprint.json']);}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'조립 실패');}
  finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setPending(false);}}
 }
 function save(name:string){
  if(dirty||pending||error||!Object.hasOwn(approved,name))return;
  const url=URL.createObjectURL(new Blob([approved[name]],{type:name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.css')?'text/css;charset=utf-8':'application/json;charset=utf-8'}));urls.current.add(url);
  const a=document.createElement('a');a.href=url;a.download=name;a.click();window.setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},1000);
 }
 return <section className={styles.workbench} data-testid="chart-data-editor">
  <form onSubmit={e=>{e.preventDefault();void apply();}}><fieldset disabled={pending} className={styles.fields}><legend>차트 데이터 편집</legend>
   {valid&&spec&&typeof spec.data.title==='string'?<label>차트 제목<input value={spec.data.title} onChange={e=>change(pretty({...spec,data:{...spec.data,title:e.target.value}}))}/></label>:null}
   <label>차트 견본 JSON<textarea rows={14} value={draft} onChange={e=>change(e.target.value)} spellCheck={false}/></label>
   <div className={styles.actions}><button type="submit" disabled={!valid||!dirty||pending}>차트 재조립</button><button type="button" disabled={!dirty} onClick={()=>change(approved['blueprint.json'])}>미적용 변경 취소</button><button type="button" onClick={()=>change(initialFiles['blueprint.json'])}>등록 견본 복원</button></div>
  </fieldset></form>
  {error?<p role="alert" data-testid="chart-edit-error">{error}</p>:null}
  <p role="status">{pending?'Core 검증 중':dirty?'미적용 변경 · 이전 승인 결과 표시':'현재 승인된 차트'}</p>
  <div className={styles.actions}>{[320,390,768,1280].map(w=><button type="button" key={w} aria-pressed={w===width} onClick={()=>setWidth(w)}>{w}px</button>)}</div>
  <div className={styles.preview}><iframe title="승인 차트" sandbox="" srcDoc={approved['index.html']} width={width} height={600}/></div>
  <div className={styles.actions}>{['index.html','tokens.css','tokens.json','blueprint.json'].map(name=><button key={name} disabled={dirty||pending||Boolean(error)} onClick={()=>save(name)}>{name}</button>)}</div>
  <p>데이터는 검증 요청으로 서버에 전달됩니다. 민감한 실제 데이터를 입력하지 마세요. 저장되는 견본 JSON은 전체 페이지 Blueprint가 아닙니다.</p>
 </section>;
}
