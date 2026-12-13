// EXP-01D: internal adapter to the existing public page contract, not a new public material.
// The existing analytic table accepts at most 8 columns including axis + total.
// Never silently clip dimensions or turn unknown values into numeric zero.
import {buildPivot} from './pivot-matrix-candidate.mjs';

const hasGap = cell => cell.unknown > 0 || cell.missing > 0;
const number = value => value === null ? '—' : String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const describe = cell => [number(cell.value), cell.unknown ? '미측정 '+cell.unknown+'건' : '', cell.missing ? '기록 없음 '+cell.missing+'칸' : ''].filter(Boolean).join(' · ');

export function pivotPageRequest(input, {mode = 'light'} = {}) {
  const d = buildPivot(input);
  if (d.columns.length > 6) throw new RangeError('Existing analytic table supports at most 6 pivot columns plus axis and total');
  if (!['light','dark'].includes(mode)) throw new TypeError('Invalid mode');
  const series = [...d.columns.map((column,j)=>({id:'pivot-'+j,label:column.label,values:d.values.map(row=>row[j]),total:d.columnTotals[j]})), {id:'pivot-total',label:'관측 합계',values:d.rowTotals,total:d.total}];
  // A numeric column may not contain a missing or partial value: its formatter
  // coerces null/string to numbers. Keep such entire columns textual and disable
  // sort rather than making false numeric claims. Full columns remain numeric.
  const columns = [{id:'pivot-axis',label:d.rowLabel}, ...series.map(s=>({id:s.id,label:s.label,kind:[...s.values,s.total].every(c=>c.value!==null&&!hasGap(c))?'number':'text'}))];
  const valueFor = (s,c) => columns.find(col=>col.id===s.id).kind==='number' ? c.value : describe(c);
  const rows = d.rows.map((row,i)=>({id:'pivot-row-'+i,'pivot-axis':row.label,...Object.fromEntries(series.map(s=>[s.id,valueFor(s,s.values[i])]))}));
  const totals = Object.fromEntries(series.map(s=>[s.id,valueFor(s,s.total)]));
  const partial = hasGap(d.total);
  return {purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,mode,
    content:{title:d.title,description:d.rowLabel+' × '+d.columnLabel+' · '+d.measure+' ('+d.unit+')',
      kpis:[{label:'관측 합계',value:number(d.total.value),unit:d.total.value===null?'':d.unit,caption:'숫자 관측만 합산'},{label:'숫자 관측',value:String(d.total.observed),unit:'건'},{label:'미측정',value:String(d.total.unknown),unit:'건'},{label:'기록 없음',value:String(d.total.missing),unit:'칸'}]},
    components:[{purpose:'purpose:table.analytic',slot:'detail',variant:{summary:'footer',bars:'none'},props:{state:partial?'partial':'ready',sortable:false},content:{title:d.measure+' 비교',note:'단위: '+d.unit+' · 관측 합계는 숫자 기록만 합산합니다. 미측정과 기록 없음은 0이 아닙니다.',columns,rows,totals,totalLabel:'관측 합계',...(partial?{message:'미측정 또는 기록이 없는 구간을 포함합니다.'}:{})}}]};
}
