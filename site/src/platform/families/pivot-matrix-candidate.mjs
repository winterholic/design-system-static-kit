// EXP-01C internal read-only comparison candidate; not a public material.
function buildPivot(input) {
  const fail = message => { throw new TypeError(message); };
  const closed = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => keys.includes(k)) && keys.every(k => Object.hasOwn(v,k));
  const text = (v,max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
  const id = v => typeof v === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(v);
  if (!closed(input,['title','rowLabel','columnLabel','measure','unit','rows','columns','records'])) fail('Invalid pivot input');
  for (const k of ['title','rowLabel','columnLabel','measure','unit']) if (!text(input[k],100)) fail('Invalid label: '+k);
  function axis(items,max) {
    if (!Array.isArray(items) || items.length < 1 || items.length > max) fail('Invalid axis length');
    const seen = new Set();
    return items.map(x => {
      if (!closed(x,['id','label']) || !id(x.id) || seen.has(x.id) || !text(x.label,120)) fail('Invalid axis member');
      seen.add(x.id);
      return {id:x.id,label:x.label};
    });
  }
  const rows=axis(input.rows,40), columns=axis(input.columns,16);
  if (!Array.isArray(input.records) || input.records.length>2000) fail('Invalid records');
  const make=()=>({count:0,unknown:0,sum:0});
  const cells=rows.map(()=>columns.map(make)), ri=new Map(rows.map((x,i)=>[x.id,i])), ci=new Map(columns.map((x,i)=>[x.id,i]));
  const ids=new Set();
  for (const r of input.records) {
    if (!closed(r,['id','row','column','value']) || !id(r.id) || ids.has(r.id) || !ri.has(r.row) || !ci.has(r.column)) fail('Invalid or duplicate record');
    if (r.value!==null && (!Number.isSafeInteger(r.value) || Math.abs(r.value)>1_000_000_000)) fail('Invalid integer measure');
    ids.add(r.id);
    const cell=cells[ri.get(r.row)][ci.get(r.column)];
    if (r.value===null) cell.unknown++;
    else {cell.count++;cell.sum+=r.value;}
  }
  const result = a => ({value:a.count ? a.sum : null, observed:a.count, unknown:a.unknown, missing:a.count+a.unknown===0?1:0});
  const combine = items => {
    const out={value:null,observed:0,unknown:0,missing:0};
    for(const x of items){out.observed+=x.observed;out.unknown+=x.unknown;out.missing+=x.missing;if(x.value!==null)out.value=(out.value??0)+x.value;}
    return out;
  };
  const values=cells.map(r=>r.map(result));
  const rowTotals=values.map(combine), columnTotals=columns.map((_,j)=>combine(values.map(r=>r[j])));
  return {title:input.title,rowLabel:input.rowLabel,columnLabel:input.columnLabel,measure:input.measure,unit:input.unit,rows,columns,values,rowTotals,columnTotals,total:combine(rowTotals)};
}

function escapePivot(v) {
  return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function renderPivotCandidate(input,instance='pivot-candidate') {
  if(typeof instance!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(instance)) throw new TypeError('Invalid instance id');
  const d=buildPivot(input),e=escapePivot;
  function cell(c,total=false) {
    const gap=c.missing>0||c.unknown>0;
    const state=c.value===null?(c.unknown?'unknown':'missing'):(gap?'partial':'ready');
    const detail=[c.unknown?`미측정 ${c.unknown}건`:'',c.missing?`기록 없음 ${c.missing}칸`:''].filter(Boolean).join(' · ');
    const value=c.value===null?'—':String(c.value).replace(/\B(?=(\d{3})+(?!\d))/g,',');
    return `<td data-pivot-state="${state}"${total?' class="pv-total"':''}><span class="pv-number">${value}</span>${detail?`<small>${detail}</small>`:''}</td>`;
  }
  return `<section class="pv-candidate" aria-labelledby="${instance}-title"><header><p class="pv-kicker">비교 분석 · 합계</p><h2 id="${instance}-title">${e(d.title)}</h2><p>${e(d.rowLabel)} × ${e(d.columnLabel)} · ${e(d.measure)} (${e(d.unit)})</p></header><div class="pv-scroll" role="region" tabindex="0" aria-labelledby="${instance}-title" aria-describedby="${instance}-note"><table><caption>${e(d.measure)} (${e(d.unit)})</caption><thead><tr><th scope="col">${e(d.rowLabel)} / ${e(d.columnLabel)}</th>${d.columns.map(c=>`<th scope="col">${e(c.label)}</th>`).join('')}<th scope="col" class="pv-total">관측 합계</th></tr></thead><tbody>${d.rows.map((r,i)=>`<tr><th scope="row">${e(r.label)}</th>${d.values[i].map(c=>cell(c)).join('')}${cell(d.rowTotals[i],true)}</tr>`).join('')}</tbody><tfoot><tr><th scope="row">관측 합계</th>${d.columnTotals.map(c=>cell(c,true)).join('')}${cell(d.total,true)}</tr></tfoot></table></div><p id="${instance}-note" class="pv-note">합계는 숫자가 기록된 값만 더합니다. 0은 측정값이며, 미측정과 기록 없음은 0으로 계산하지 않습니다. 기록이 없는 축 조합도 표시합니다.</p></section>`;
}

const PIVOT_CANDIDATE_CSS = ".pv-candidate{min-width:0;display:grid;gap:var(--kit-sp-item);color:var(--kit-text);background:var(--kit-surface);font:inherit}.pv-candidate header{display:grid;gap:var(--kit-sp-tight)}.pv-candidate h2{margin:0;font:650 var(--kit-t-sub)/1.3 var(--kit-heading);overflow-wrap:anywhere}.pv-candidate p{margin:0;color:var(--kit-muted);font-size:var(--kit-t-small);overflow-wrap:anywhere}.pv-candidate .pv-kicker{font-size:var(--kit-t-caption);font-weight:600}.pv-scroll{overflow:auto;max-width:100%;max-height:28rem;border:1px solid var(--kit-border)}.pv-scroll:focus-visible{outline:2px solid var(--kit-focus);outline-offset:2px}.pv-scroll table{width:100%;min-width:100%;border-collapse:separate;border-spacing:0;font-size:var(--kit-t-small)}.pv-scroll caption{text-align:start;padding:var(--kit-sp-near);color:var(--kit-muted)}.pv-scroll th,.pv-scroll td{padding:var(--kit-sp-near) var(--kit-sp-item);background:var(--kit-surface);border-block-end:1px solid var(--kit-border);vertical-align:top;min-width:7rem}.pv-scroll th{font-weight:600;text-align:start;overflow-wrap:anywhere}.pv-scroll thead th{position:sticky;top:0;z-index:2;background:var(--kit-sunken)}.pv-scroll tr>th:first-child{position:sticky;left:0;z-index:1;min-width:9rem;max-width:14rem;border-inline-end:1px solid var(--kit-border)}.pv-scroll thead tr>th:first-child{z-index:3}.pv-scroll td{text-align:end;font-variant-numeric:tabular-nums}.pv-number{white-space:nowrap}.pv-scroll small{display:block;color:var(--kit-muted);font-size:var(--kit-t-caption);overflow-wrap:anywhere}.pv-scroll .pv-total,.pv-scroll tfoot th{background:var(--kit-soft);font-weight:650}.pv-scroll td[data-pivot-state=missing] .pv-number,.pv-scroll td[data-pivot-state=unknown] .pv-number{color:var(--kit-muted)}.pv-scroll tfoot>*{border-block-start:1px solid var(--kit-border)}@media(max-width:640px){.pv-scroll th,.pv-scroll td{padding:var(--kit-sp-near)}.pv-scroll tr>th:first-child{min-width:7rem;max-width:9rem}}";
export {buildPivot,renderPivotCandidate,PIVOT_CANDIDATE_CSS};
