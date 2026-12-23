import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {catalogDetailRows,catalogDetailView,exportCatalogDetail} from '@/features/components/material-detail.mjs';
import {material,purposeFamilies} from '@/features/platform/platform.server';
import {composeLayout,candidatesForSlot} from '@/features/platform/layout-composition.mjs';
import {LayoutCompositionEditor} from '@/features/platform/LayoutCompositionEditor';
export const metadata={title:'레이아웃 슬롯 조립 | Studio'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
type SlotRecord={name:string;label?:string;min:number;max:number;accepts:string[]};
export default async function LayoutComposePage({searchParams}:Props){
 const q=await searchParams;
 const choices=catalogDetailRows().filter(row=>row.kind==='layout');
 const id=q.layout??'layout:equal-grid';
 const selected=typeof id==='string'&&choices.some(c=>c.type===id)?id:null;
 const detail=selected?catalogDetailView(selected):null,record=selected?material(selected):null,families=purposeFamilies();
 const base=detail?exportCatalogDetail(detail,{}):null;
 const initial=base?.ok?composeLayout(JSON.parse(base.files['blueprint.json'])):null;
 const slots=record&&families.ok&&Array.isArray(record.slots)?(record.slots as SlotRecord[]).map(slot=>({name:slot.name,label:slot.label??slot.name,min:slot.min,max:slot.max,choices:candidatesForSlot(slot,families.value.items).map((f:typeof families.value.items[number])=>({id:f.id,label:f.label,example:f.example}))})):null;
 const densities=(record?.density as {allowed?:string[]}|undefined)?.allowed;
 return <PageShell eyebrow="Studio · 복합 배치" title="레이아웃 슬롯 조립" lead="실제 등록 재료의 슬롯별 구성과 콘텐츠를 수정한 뒤 Core 검증을 통과한 결과만 내보냅니다. 전체 페이지 편집과는 별도 견본입니다.">
 <p><Link href="/studio/assemble" prefetch={false}>범용 페이지 조립</Link></p>
 <form action="/studio/layout-compose" method="get"><label htmlFor="layout-compose-select">레이아웃</label><select id="layout-compose-select" name="layout" defaultValue={selected??''}>{!selected?<option value="">선택</option>:null}{choices.map(row=><option value={row.type} key={row.type}>{row.label}</option>)}</select><button type="submit">기본 견본 열기</button></form>
 <p>다른 레이아웃을 열면 현재 편집은 유지되지 않습니다. 필요하면 견본 JSON을 먼저 내려받으세요.</p>
 {initial?.ok&&slots&&densities?<LayoutCompositionEditor key={selected} initial={initial.value} slots={slots} densities={densities}/>:<p role="alert" data-testid="layout-compose-unavailable">등록 레이아웃 또는 Core 기본 견본을 확인하지 못했습니다.</p>}
 </PageShell>;
}
