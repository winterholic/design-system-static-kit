'use client';
import styles from './native-study.module.css';
type RecordValue=Record<string,unknown>;
const record=(v:unknown):v is RecordValue=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const numberValue=(v:unknown):v is number|null=>v===null||typeof v==='number';
const textValue=(v:unknown):v is string=>typeof v==='string';
const SAMPLE_STROKES=[[[40,95],[60,70],[85,100],[110,68],[130,95]],[[150,100],[175,75],[200,100],[230,65],[260,95]]];
function read(raw:string):RecordValue|null{try{const v:unknown=JSON.parse(raw);return record(v)?v:null;}catch{return null;}}
export function NativeStudyFields({preset,raw,pending,onChange,allowRegisteredBasis=false}:{preset:string;raw:string;pending:boolean;onChange:(next:RecordValue)=>void;allowRegisteredBasis?:boolean}){
 const value=read(raw);if(!value)return null;
 const set=(patch:RecordValue)=>onChange({...value,...patch});
 const text=(label:string,v:string,maxLength:number,change:(v:string)=>void)=><label>{label}<input type="text" value={v} maxLength={maxLength} onChange={e=>change(e.target.value)}/></label>;
 const number=(label:string,v:number|null,min:number,max:number,change:(v:number|null)=>void)=><label>{label}<input type="number" value={v??''} min={min} max={max} step={1} onChange={e=>change(e.target.value===''?null:e.target.valueAsNumber)}/></label>;
 let fields;
 if(preset==='inline-edit'&&textValue(value.value))fields=text('초기 문구',value.value,80,v=>set({value:v}));
 else if(preset==='angle-slider'&&numberValue(value.value))fields=number('초기 각도 (도)',value.value,0,359,v=>set({value:v}));
 else if((preset==='text-morph'||preset==='text-scramble')&&Array.isArray(value.labels)&&value.labels.length===2&&value.labels.every(textValue)){
  const labels=value.labels as string[];fields=labels.map((v,i)=><div key={i}>{text('전환 문구 '+(i+1),v,48,next=>set({labels:labels.map((old,j)=>i===j?next:old)}))}</div>);
 }else if(preset==='tilt-card'&&textValue(value.label)&&textValue(value.body)){
  fields=<>{text('카드 제목',value.label,48,v=>set({label:v}))}{text('카드 설명',value.body,200,v=>set({body:v}))}</>;
 }else if(preset==='transition-panel'&&Array.isArray(value.panels)&&value.panels.length>=2&&value.panels.length<=4&&value.panels.every(p=>record(p)&&textValue(p.label)&&textValue(p.body))){
  const panels=value.panels as (RecordValue&{label:string;body:string})[];
  fields=<>{panels.map((p,i)=><div key={i} className={styles.fieldGroup}>{text('패널 '+(i+1)+' 제목',p.label,32,v=>set({panels:panels.map((old,j)=>j===i?{...old,label:v}:old)}))}{text('패널 '+(i+1)+' 내용',p.body,200,v=>set({panels:panels.map((old,j)=>j===i?{...old,body:v}:old)}))}<button type="button" disabled={panels.length<=2} onClick={()=>set({panels:panels.filter((_,j)=>j!==i)})}>패널 {i+1} 제거</button></div>)}<button type="button" disabled={panels.length>=4} onClick={()=>{let n=1;while(panels.some(p=>p.label==='Panel '+n))n++;set({panels:[...panels,{label:'Panel '+n,body:'Review the next item.'}]});}}>패널 추가</button></>;
 }else if(preset==='cascade-select'&&Array.isArray(value.groups)&&textValue(value.group)&&textValue(value.option)&&value.groups.every(g=>record(g)&&textValue(g.id)&&textValue(g.label)&&Array.isArray(g.options)&&g.options.every(o=>record(o)&&textValue(o.id)&&textValue(o.label)))){
  const groups=value.groups as {id:string;label:string;options:{id:string;label:string;disabled?:boolean}[]}[],options=groups.find(g=>g.id===value.group)?.options??[];
  const nextId=(prefix:string,used:readonly {id:string}[])=>{let n=1;while(used.some(x=>x.id===prefix+'-'+n))n++;return prefix+'-'+n;};
  const changeGroups=(next:typeof groups)=>{const group=next.find(g=>g.id===value.group),option=group?.options.find(o=>o.id===value.option&&!o.disabled);set({groups:next,group:group?.id??'',option:option?.id??''});};
  const changeOptions=(gi:number,next:typeof options)=>changeGroups(groups.map((g,j)=>gi===j?{...g,options:next}:g));
  const manageable=groups.length>=1&&groups.length<=8&&new Set(groups.map(g=>g.id)).size===groups.length&&groups.every(g=>/^[a-z][a-z0-9-]{0,31}$/.test(g.id)&&g.options.length<=12&&new Set(g.options.map(o=>o.id)).size===g.options.length&&g.options.every(o=>/^[a-z][a-z0-9-]{0,31}$/.test(o.id)&&(o.disabled===undefined||typeof o.disabled==='boolean')));
  fields=<><label>초기 그룹<select aria-label="초기 그룹" value={value.group} onChange={e=>set({group:e.target.value,option:''})}><option value="">선택하지 않음</option>{groups.map((g,i)=><option key={i} value={g.id}>{g.label}</option>)}</select></label><label>초기 옵션<select aria-label="초기 옵션" value={value.option} disabled={!options.some(o=>!o.disabled)} onChange={e=>set({option:e.target.value})}><option value="">선택하지 않음</option>{options.map((o,i)=><option key={i} value={o.id} disabled={o.disabled}>{o.label}</option>)}</select></label>
  {manageable?<details><summary>그룹 구성 편집</summary><p>그룹 {groups.length}/8 · 그룹당 옵션 최대 12개. 선택한 옵션을 제거하거나 비활성화하면 초기 선택을 해제합니다.</p>
  {groups.map((g,gi)=><fieldset key={g.id} data-testid={'cascade-group-'+g.id} className={styles.fields}><legend>그룹 {gi+1} · {g.id}</legend>
  {text('그룹 이름',g.label,80,v=>changeGroups(groups.map((old,j)=>gi===j?{...old,label:v}:old)))}
  <button type="button" disabled={groups.length<=1} onClick={()=>changeGroups(groups.filter((_,j)=>j!==gi))}>그룹 제거</button>
  {g.options.map((o,oi)=><div key={o.id} data-testid={'cascade-option-'+o.id} className={styles.fieldGroup}><small>{o.id} · {o.disabled?'비활성':'활성'}</small>
  {text('옵션 이름',o.label,80,v=>changeOptions(gi,g.options.map((old,j)=>oi===j?{...old,label:v}:old)))}
  <button type="button" onClick={()=>changeOptions(gi,g.options.map((old,j)=>oi===j?{...old,disabled:!old.disabled}:old))}>{o.disabled?'옵션 활성화':'옵션 비활성화'}</button>
  <button type="button" onClick={()=>changeOptions(gi,g.options.filter((_,j)=>j!==oi))}>옵션 제거</button></div>)}
  <button type="button" disabled={g.options.length>=12} onClick={()=>{const id=nextId('option',g.options);changeOptions(gi,[...g.options,{id,label:'새 옵션 '+id.slice(7),disabled:false}]);}}>옵션 추가</button></fieldset>)}
  <button type="button" disabled={groups.length>=8} onClick={()=>{const id=nextId('group',groups);changeGroups([...groups,{id,label:'새 그룹 '+id.slice(6),options:[]}]);}}>그룹 추가</button>
  </details>:<p>그룹 ID, 개수 또는 옵션 구성이 올바르지 않습니다. 아래 JSON에서 수정하세요.</p>}
  <small>ID는 안정적으로 유지됩니다. ID 변경이나 고급 데이터 수정은 아래 JSON을 사용하세요. 실제 유효성은 Core가 검사합니다.</small></>;

 }else if(['image-crop','signature-pad','creative-review'].includes(preset)){
  const crop=value.crop,strokes=value.strokes,hasCrop=preset!=='signature-pad',hasStrokes=preset!=='image-crop';
  if(hasCrop&&(!record(crop)||!['x','y','width','height'].every(k=>numberValue(crop[k]))))return null;
  if(hasStrokes&&!Array.isArray(strokes))return null;
  const v=record(crop)?crop:{};
  fields=<>{allowRegisteredBasis&&preset==='image-crop'&&<label>조립 기반<select aria-label="조립 기반" value={value.basis==='registered'?'registered':'isolated'} onChange={e=>{const next={...value};if(e.target.value==='registered')next.basis='registered';else delete next.basis;onChange(next);}}><option value="isolated">기존 독립 견본</option><option value="registered">등록 재료 기반 확장</option></select></label>}{hasCrop&&<><div className={styles.fieldGroup}>{(['x','y','width','height'] as const).map((k,i)=><div key={k}>{number(['왼쪽 (px)','위쪽 (px)','너비 (px)','높이 (px)'][i],v[k] as number|null,i<2?0:16,[304,164,320,180][i],n=>set({crop:{...v,[k]:n}}))}</div>)}</div><small>320 × 180 합성 이미지 내부의 사각형을 입력합니다. 실제 경계 검증은 Core가 수행합니다.</small></>}{hasStrokes&&<div className={styles.fieldGroup}><p>샘플 획 {Array.isArray(strokes)?strokes.length:0}개</p><button type="button" onClick={()=>set({strokes:SAMPLE_STROKES})}>합성 획 예시 적용</button><button type="button" onClick={()=>set({strokes:[]})}>획 비우기</button><small>실제 서명이나 개인정보를 입력하지 마세요. 미리보기 안의 드로잉은 로컬 상태이며 자동 저장되지 않습니다.</small></div>}</>;
 }
 else return null;
 return <fieldset data-testid="native-study-fields" className={styles.fields} disabled={pending}><legend>견본 데이터 편집</legend>{allowRegisteredBasis&&['transition-panel','tilt-card','cascade-select','inline-edit','angle-slider','text-morph'].includes(preset)&&<label>조립 기반<select aria-label="조립 기반" value={value.basis==='registered'?'registered':'isolated'} onChange={e=>{const next={...value};if(e.target.value==='registered')next.basis='registered';else delete next.basis;onChange(next);}}><option value="isolated">기존 독립 견본</option><option value="registered">등록 재료 기반 확장</option></select></label>}{fields}</fieldset>;
}
