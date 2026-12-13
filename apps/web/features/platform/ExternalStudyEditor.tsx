'use client';
import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import type {ExternalStudyValue} from './external-study.server';
import type {Envelope} from './types';
import styles from './external-study.module.css';
type Content=Record<string,string|number|string[]>;
const fieldLabels:Record<string,string>={filename:'파일명',before:'변경 전 코드',after:'변경 후 코드',lines:'로그 (한 줄에 하나)',items:'항목 (한 줄에 하나)',label:'레이블',state:'상태',seed:'시드',layout:'배치',labels:'단계 이름 (한 줄에 하나)'};
function draftOf(content:Content){return Object.fromEntries(Object.entries(content).map(([k,v])=>[k,Array.isArray(v)?v.join('\n'):String(v)]));}
function contentOf(draft:Record<string,string>,shape:Content):Content{return Object.fromEntries(Object.entries(shape).map(([k,v])=>[k,Array.isArray(v)?draft[k].replace(/\r\n/g,'\n').split('\n'):typeof v==='number'?Number(draft[k]):draft[k]]));}
export function ExternalStudyEditor({initial,width,materialOptions,interactiveComposition=false}:{initial:ExternalStudyValue;width:number;materialOptions?:readonly string[];interactiveComposition?:boolean}){
 const shape=initial.envelope.content??{},[draft,setDraft]=useState(()=>draftOf(shape)),[applied,setApplied]=useState(initial),[pending,setPending]=useState(false),[error,setError]=useState(''),[replay,setReplay]=useState('');
 const active=useRef<AbortController|null>(null),urls=useRef(new Set<string>()),box=useRef<HTMLDivElement>(null),[scale,setScale]=useState(0);
 const dirty=JSON.stringify(draft)!==JSON.stringify(draftOf(applied.envelope.content??{}));
 const height=width===390?1100:900;
 useEffect(()=>{const el=box.current;if(!el)return;const measure=()=>setScale(Math.min(1,el.clientWidth/width));measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();},[width]);
 useEffect(()=>()=>{active.current?.abort();for(const url of urls.current)URL.revokeObjectURL(url);urls.current.clear();},[]);
 const update=(key:string,value:string)=>setDraft(prev=>({...prev,[key]:value}));
 async function apply(content:unknown){
  if(active.current)return;const controller=new AbortController();active.current=controller;setPending(true);setError('');
  try{const res=await fetch('/platform/external-study',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({version:1,preset:initial.envelope.preset,mode:initial.envelope.mode,content}),signal:controller.signal,cache:'no-store'});
   if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('편집 요청을 처리할 수 없습니다 ('+res.status+').');
   const result=await res.json() as Envelope<ExternalStudyValue>;
   if(!result.ok)throw new Error(result.errors.map(e=>e.path+': '+e.message).join(' · '));
   if(!res.ok||!result.value.envelope.content)throw new Error('잘못된 조립 응답');
   if(controller.signal.aborted)return;setApplied(result.value);setDraft(draftOf(result.value.envelope.content));
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'조립 실패');}
  finally{if(active.current===controller){active.current=null;if(!controller.signal.aborted)setPending(false);}}
 }
 function submit(ev:FormEvent<HTMLFormElement>){ev.preventDefault();if('seed' in draft&&!/^\d+$/.test(draft.seed)){setError('시드는 0~65535의 정수여야 합니다.');return;}const content=contentOf(draft,shape);if(materialOptions&&Array.isArray(content.items))content.items=content.items.filter(Boolean);void apply(content);}
 function importReplay(){try{if(replay.length>32000)throw new Error('재생 JSON이 너무 큽니다.');const q=JSON.parse(replay);if(!q||q.version!==1||q.preset!==initial.envelope.preset||q.mode!==initial.envelope.mode||!q.content||Object.keys(q).some(k=>!['version','preset','mode','content'].includes(k)))throw new Error('현재 재료·색 모드와 동일한 재생 JSON을 사용하세요.');void apply(q.content);}catch(e){setError(e instanceof Error?e.message:'잘못된 재생 JSON');}}
 function download(part:'html'|'replay'|'notice'|'manifest'){
  const body=part==='html'?applied.standalone:part==='notice'?applied.externalStudy.noticeText:JSON.stringify(part==='replay'?applied.envelope:{manifest:applied.manifest,externalStudy:applied.externalStudy},null,2)+'\n';
  const type=part==='html'?'text/html':part==='notice'?'text/plain':'application/json',suffix=part==='html'?'.html':part==='notice'?'-NOTICE.txt':'-'+part+'.json';
  const url=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));urls.current.add(url);
  const link=document.createElement('a');link.href=url;link.download=initial.envelope.preset.replace(/:/g,'-')+suffix;document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},1000);
 }
 return <div className={styles.editor}><form onSubmit={submit}><fieldset disabled={pending} className={styles.fields}><legend>견본 데이터 편집</legend>{Object.entries(shape).map(([key,value])=><label key={key}>{fieldLabels[key]??key}{key==='layout'&&materialOptions?<select value={draft[key]} onChange={ev=>update(key,ev.target.value)}><option value="grid">그리드</option><option value="stack">세로 배치</option></select>:key==='state'?<select value={draft[key]} onChange={ev=>update(key,ev.target.value)}>{['idle','working','complete','error'].map(v=><option key={v}>{v}</option>)}</select>:key==='items'&&materialOptions?<span>{[0,1,2].map(i=><select key={i} aria-label={(interactiveComposition?'재료 ':'표면 ')+(i+1)} value={draft.items.split('\n')[i]??''} onChange={ev=>{const rows=Array.from({length:3},(_,j)=>draft.items.split('\n')[j]??'');rows[i]=ev.target.value;update('items',rows.join('\n'));}}><option value="">선택하지 않음</option>{materialOptions.map(id=><option value={id} key={id}>{id}</option>)}</select>)}<small>{interactiveComposition?'최대 3개 · 반복 배치 가능 · 독립 상태':'최대 3종 · 중복 불가 · 필터 사용 재료는 최대 1종'}</small></span>:Array.isArray(value)||key==='before'||key==='after'?<textarea rows={Array.isArray(value)?4:5} maxLength={key==='before'||key==='after'?2400:1600} value={draft[key]} onChange={ev=>update(key,ev.target.value)}/>:<input value={draft[key]} type={typeof value==='number'?'number':'text'} min={typeof value==='number'?0:undefined} max={typeof value==='number'?65535:undefined} maxLength={80} required onChange={ev=>update(key,ev.target.value)}/>}</label>)}<div className={styles.links}><button type="submit">{pending?'조립 중':'데이터 적용'}</button><button type="button" onClick={()=>{setDraft(draftOf(shape));setError('');}}>기본값 복원</button></div></fieldset></form>
 <details><summary>재생 JSON 불러오기</summary><label>동일 재료 및 색 모드의 재생 JSON<textarea value={replay} rows={4} maxLength={32000} onChange={ev=>setReplay(ev.target.value)}/></label><button type="button" disabled={pending||!replay.trim()} onClick={importReplay}>재생 JSON 적용</button></details>
 {error&&<p role="alert">{error}</p>}<p role="status">{pending?'Core에서 조립 중':dirty?'입력이 변경되었습니다. 적용 후 내보낼 수 있습니다.':'현재 적용된 데이터의 실제 Core 결과입니다.'}</p>
 <div ref={box} className={styles.frameBox} style={{aspectRatio:width+'/'+height,maxWidth:width}}>{scale>0&&<iframe key={applied.standalone} title="편집된 외부 재료 미리보기" srcDoc={applied.standalone} sandbox="allow-scripts" loading="lazy" className={styles.frame} style={{width,height,transform:'scale('+scale+')'}}/>}</div>
 <div className={styles.links}>{(['html','replay','notice','manifest'] as const).map(part=><button type="button" key={part} disabled={pending||dirty} onClick={()=>download(part)}>{({html:'HTML',replay:'재생 JSON',notice:'라이선스·출처',manifest:'조립 기록'})[part]} 다운로드</button>)}</div></div>;
}
