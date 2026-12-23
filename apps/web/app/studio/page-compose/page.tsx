import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {assembleDesign,purposeFamilies} from '@/features/platform/platform.server';
import {PAGE_COMPOSITION_PRESETS,pageCompositionSelection,pageCompositionRequest,pageCompositionChoices} from '@/features/platform/page-composition.mjs';
import {PageCompositionEditor} from '@/features/platform/PageCompositionEditor';
import type {AssembleRequest} from '@/features/platform/types';
export const metadata={title:'복합 페이지 조립 | Studio'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function PageCompose({searchParams}:Props){
 const raw=await searchParams;
 const query=new URLSearchParams(Object.entries(raw).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const selection=pageCompositionSelection(query),request=selection?pageCompositionRequest(selection) as AssembleRequest:null;
 const list=purposeFamilies(),result=request?assembleDesign(request):null;
 const candidate=result?.ok?result.value.candidates[0]:null;
 return <PageShell eyebrow="Studio · 실제 페이지" title="복합 페이지 조립" lead="기존 업무·도메인 견본을 출발점으로 여러 목적 재료를 함께 조립합니다. 합성 데이터의 편집 작업대이며 실제 운영 서비스가 아닙니다.">
  <p><Link href="/studio/assemble" prefetch={false}>기본 페이지 조립</Link> · <Link href="/studio/workspaces" prefetch={false}>전문 작업 공간</Link></p>
  <form method="get" action="/studio/page-compose"><label htmlFor="page-compose-preset">출발 견본</label><select id="page-compose-preset" name="preset" defaultValue={selection?.id??''}>{!selection?<option value="">선택</option>:null}{PAGE_COMPOSITION_PRESETS.map(p=><option value={p.id} key={p.id}>{p.label}</option>)}</select><button type="submit">견본 열기</button></form>
  <p>다른 견본으로 이동하면 편집 상태를 초기화합니다. 현재 요청 JSON을 먼저 저장할 수 있습니다.</p>
  {selection&&request&&list.ok&&candidate?.quality.ok&&candidate.value.blueprint?<PageCompositionEditor key={selection.id} initialRequest={request} initialOutput={candidate.value} choices={pageCompositionChoices(request,list.value.items)}/>:<p role="alert" data-testid="page-composition-unavailable">등록 견본 또는 Core 승인 결과를 확인하지 못했습니다.</p>}
 </PageShell>;
}
