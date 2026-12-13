'use client';
import styles from './native-study.module.css';
type RecordValue=Record<string,unknown>;
const record=(v:unknown):v is RecordValue=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const numberValue=(v:unknown):v is number|null=>v===null||typeof v==='number';
const textValue=(v:unknown):v is string=>typeof v==='string';
const SAMPLE_STROKES=[[[40,95],[60,70],[85,100],[110,68],[130,95]],[[150,100],[175,75],[200,100],[230,65],[260,95]]];
function read(raw:string):RecordValue|null{try{const v:unknown=JSON.parse(raw);return record(v)?v:null;}catch{return null;}}
export function NativeStudyFields({preset,raw,pending,onChange}:{preset:string;raw:string;pending:boolean;onChange:(next:RecordValue)=>void}){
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
  fields=<><label>초기 그룹<select value={value.group} onChange={e=>set({group:e.target.value,option:''})}><option value="">선택하지 않음</option>{groups.map((g,i)=><option key={i} value={g.id}>{g.label}</option>)}</select></label><label>초기 옵션<select value={value.option} disabled={!options.some(o=>!o.disabled)} onChange={e=>set({option:e.target.value})}><option value="">선택하지 않음</option>{options.map((o,i)=><option key={i} value={o.id} disabled={o.disabled}>{o.label}</option>)}</select></label><small>그룹과 옵션 구성 자체는 아래 JSON에서 변경할 수 있습니다.</small></>;
 }else if(['image-crop','signature-pad','creative-review'].includes(preset)){
  const crop=value.crop,strokes=value.strokes,hasCrop=preset!=='signature-pad',hasStrokes=preset!=='image-crop';
  if(hasCrop&&(!record(crop)||!['x','y','width','height'].every(k=>numberValue(crop[k]))))return null;
  if(hasStrokes&&!Array.isArray(strokes))return null;
  const v=record(crop)?crop:{};
  fields=<>{hasCrop&&<><div className={styles.fieldGroup}>{(['x','y','width','height'] as const).map((k,i)=><div key={k}>{number(['왼쪽 (px)','위쪽 (px)','너비 (px)','높이 (px)'][i],v[k] as number|null,i<2?0:16,[304,164,320,180][i],n=>set({crop:{...v,[k]:n}}))}</div>)}</div><small>320 × 180 합성 이미지 내부의 사각형을 입력합니다. 실제 경계 검증은 Core가 수행합니다.</small></>}{hasStrokes&&<div className={styles.fieldGroup}><p>샘플 획 {Array.isArray(strokes)?strokes.length:0}개</p><button type="button" onClick={()=>set({strokes:SAMPLE_STROKES})}>합성 획 예시 적용</button><button type="button" onClick={()=>set({strokes:[]})}>획 비우기</button><small>실제 서명이나 개인정보를 입력하지 마세요. 미리보기 안의 드로잉은 로컬 상태이며 자동 저장되지 않습니다.</small></div>}</>;
 }
 else return null;
 return <fieldset data-testid="native-study-fields" className={styles.fields} disabled={pending}><legend>견본 데이터 편집</legend>{fields}</fieldset>;
}
