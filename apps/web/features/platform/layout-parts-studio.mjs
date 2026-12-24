import {assembleComponents,LAYOUT_COMPONENTS} from '@winterholic/design-system-static-kit/service';
export const LAYOUT_PART_SCHEMA='dsk-layout-part-specimen/1';
export const LAYOUT_PART_DEVICES=Object.freeze([320,390,768,1280]);
const OPTIONS={
 'component:stack':[
  {id:'tight-start',label:'촘촘 · 시작 정렬',props:{gap:'tight',align:'start',items:['등록 항목 A','등록 항목 B','등록 항목 C']}},
  {id:'near-center',label:'가까이 · 가운데 정렬',props:{gap:'near',align:'center',items:['등록 항목 A','등록 항목 B','등록 항목 C']}},
  {id:'item-stretch',label:'기본 · 너비 늘림',props:{gap:'item',align:'stretch',items:['등록 항목 A','등록 항목 B','등록 항목 C']}},
  {id:'gap-stretch',label:'넉넉 · 너비 늘림',props:{gap:'gap',align:'stretch',items:['등록 항목 A','등록 항목 B','등록 항목 C']}},
 ],
 'component:container':['narrow','standard','wide','full'].map(width=>({id:width,label:width,props:{width,content:'등록 컨테이너 콘텐츠 · 실제 Core 최대 너비'}})),
 'component:resizable-panel':['horizontal','vertical'].flatMap(direction=>[30,60].map(value=>({id:direction+'-'+value,label:direction+' '+value+'%',props:{direction,value,first:'등록 패널 A',second:'등록 패널 B',label:'등록 패널 크기 조절'}}))),
};
const registered=LAYOUT_COMPONENTS.filter(m=>m.blueprint.field==='layouts'&&Object.hasOwn(OPTIONS,m.id));
const choiceMap=new Map(registered.map(m=>[m.id,m]));
/** @returns {{id:string,label:string,options:{id:string,label:string}[]}[]} */
export function layoutPartChoices(){return registered.map(m=>({id:m.id,label:m.label,options:OPTIONS[m.id].map(({id,label})=>({id,label}))}));}
/** @param {URLSearchParams} q */
export function layoutPartSelection(q){
 const keys=['part','option','mode','device'];
 if([...q.keys()].some(k=>!keys.includes(k))||keys.some(k=>q.getAll(k).length>1))return null;
 const part=q.get('part')??'component:stack';
 if(!choiceMap.has(part))return null;
 const option=q.get('option')??OPTIONS[part][0].id,mode=q.get('mode')??'light',device=q.get('device')??'390';
 if(!OPTIONS[part].some(o=>o.id===option)||!['light','dark'].includes(mode)||!LAYOUT_PART_DEVICES.map(String).includes(device))return null;
 return {part,option,mode,device:Number(device)};
}
/** @param {{part:string,option:string,mode:string,device:number}} s */
export const layoutPartHref=s=>'/studio/layout-parts?'+new URLSearchParams({part:s.part,option:s.option,mode:s.mode,device:String(s.device)});
const pretty=v=>JSON.stringify(v,null,2)+'\n';
/** @typedef {{ok:true,files:Record<string,string>}|{ok:false,reason:string}} LayoutPartResult */
/** @returns {LayoutPartResult} */
export function layoutPartSpecimen(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.getPrototypeOf(input)!==Object.prototype||Object.keys(input).sort().join('|')!=='mode|option|part|schema'||input.schema!==LAYOUT_PART_SCHEMA||!choiceMap.has(input.part)||!['light','dark'].includes(input.mode))return {ok:false,reason:'등록된 배치 부품·표시 모드만 선택할 수 있습니다.'};
 const option=OPTIONS[input.part].find(o=>o.id===input.option);
 if(!option)return {ok:false,reason:'선택한 배치 부품의 등록 옵션이 아닙니다.'};
 const request={schema:LAYOUT_PART_SCHEMA,part:input.part,option:input.option,mode:input.mode};
 const assembly={context:'dashboard',mode:input.mode,density:'comfortable',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:[{purpose:'purpose:button.primary',visual:'family:soft',content:{label:'표본 버튼'}}],layouts:[{component:input.part,props:structuredClone(option.props)}]};
 const result=assembleComponents(assembly,{include:['standalone']});
 if(!result.ok)return {ok:false,reason:result.errors?.map(e=>e.message).join(' · ')??'Core 배치 부품 조립 실패'};
 const value=result.value;
 if(!value.standalone||!value.html.includes('data-component="'+input.part+'"'))return {ok:false,reason:'선택한 배치 부품이 실제 Core 출력에 없습니다.'};
 const manifest={schema:LAYOUT_PART_SCHEMA,scope:'standalone-layout-part-specimen',part:input.part,option:input.option,mode:input.mode,coreManifest:value.manifest};
 return {ok:true,files:{'index.html':value.standalone,'tokens.css':value.css+'\n','tokens.json':pretty(value.manifest.selection),'assembly.json':pretty(assembly),'request.json':pretty(request),'manifest.json':pretty(manifest)}};
}
/** @param {{part:string,option:string,mode:string,device:number}} selection @returns {LayoutPartResult} */
export function layoutPartResult(selection){return layoutPartSpecimen({schema:LAYOUT_PART_SCHEMA,part:selection.part,option:selection.option,mode:selection.mode});}
