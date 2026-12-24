import Link from 'next/link';
import {PageShell} from '@/shell/PageShell';
import {ChartDataEditor} from '@/features/platform/ChartDataEditor';
import {chartChoices,chartSelection,defaultChartSpecimen} from '@/features/platform/chart-studio.mjs';
export const metadata={title:'차트 데이터 작업대 | Studio'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default async function ChartStudio({searchParams}:Props){
 const raw=await searchParams;
 const query=new URLSearchParams(Object.entries(raw).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):v===undefined?[]:[[k,v]]) as [string,string][]);
 const choice=chartSelection(query),choices=chartChoices();
 const result=choice?defaultChartSpecimen(choice.id):null;
 return <PageShell eyebrow="Studio · 데이터 시각화" title="차트 데이터 작업대" lead="등록된 차트의 실제 데이터 계약을 편집하고 검증된 독립 HTML과 재생 JSON을 내려받습니다. 전체 페이지 Blueprint와는 별도의 견본입니다.">
  <nav aria-label="Studio 탐색"><Link href="/studio/layouts" prefetch={false}>레이아웃 작업대</Link> · <Link href="/studio/page-compose" prefetch={false}>복합 페이지 조립</Link></nav>
  <form method="get" action="/studio/charts"><label htmlFor="chart-studio-preset">차트 프리셋 ({choices.length}개)</label><select id="chart-studio-preset" name="preset" defaultValue={choice?.id??''}>{!choice?<option value="">선택</option>:null}{choices.map(c=><option key={c.id} value={c.id}>{c.label} · {c.kind}</option>)}</select><button type="submit">프리셋 열기</button></form>
  {choice?<p><Link prefetch={false} href={'/components/'+encodeURIComponent(choice.id)}>데이터 계약 및 차트 상세</Link> · {choice.domain} / {choice.kind}</p>:null}
  {choice&&result?.ok?<ChartDataEditor key={choice.id} initialFiles={result.files} preset={choice.id}/>:<p role="alert" data-testid="chart-studio-invalid">{result&&!result.ok?result.reason:'등록 프리셋을 선택하세요.'}</p>}
 </PageShell>;
}
