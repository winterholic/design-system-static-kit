import {escapeHTML as e} from '../../src/escape-html.mjs';
export const MODES=Object.freeze(['default','light','dark']);
export const WIDTHS=Object.freeze([1440,390]);
export const auditKey=(id,mode)=>id+':'+mode;
export function summarizeTemplateAudit(catalog,rows){
 const expected=new Set(catalog.flatMap(t=>MODES.map(m=>auditKey(t.id,m))));
 const seen=new Set(),issues=[],totals={templates:catalog.length,expected:expected.size,rendered:0,refused:0,broken:0,defaultRefused:0,layoutErrors:0,layoutWarnings:0,runtimeErrors:0,missing:0};
 for(const r of rows){
  const key=auditKey(r.id,r.mode);
  if(seen.has(key)||!expected.has(key)){issues.push('Unexpected or duplicate row: '+key);continue;}seen.add(key);
  if(r.status==='refused'){totals.refused++;if(r.mode==='default')totals.defaultRefused++;continue;}
  if(r.status!=='rendered'){totals.broken++;issues.push('Incomplete render: '+key);continue;}
  totals.rendered++;
  const widths=Array.isArray(r.widths)?r.widths:[];
  if(widths.length!==WIDTHS.length||WIDTHS.some(w=>widths.filter(x=>x.width===w&&x.metrics&&x.scan&&Object.values(x.scan.scanned??{}).some(n=>n>0)).length!==1)){issues.push('Missing or empty measurement: '+key);continue;}
  if(!r.screenshot||!r.replaySha256)issues.push('Missing screenshot or replay: '+key);
  for(const w of widths){
   if(w.cropEvidence===undefined)continue;
   const c=w.cropEvidence, findings=(w.scan.findings??[]).filter(f=>f.code==='SVG_SLICE_CROP'&&!f.exempt);
   const captures=Array.isArray(c?.captures)?c.captures:[];
   const names=new Set(captures.map(x=>x.screenshot));
   if(c?.reported!==findings.length||c?.omitted!==0||captures.length!==findings.length||names.size!==captures.length||captures.some((x,i)=>x.status!=='captured'||x.captureLocator!==findings[i].captureLocator||!x.captureLocator||!x.screenshot))issues.push('Incomplete crop evidence: '+key+' @'+w.width);
  }
  for(const w of widths)for(const f of w.scan.findings??[]){if(f.exempt)continue;if(f.severity==='error')totals.layoutErrors++;if(f.severity==='warn')totals.layoutWarnings++;}
  totals.runtimeErrors+=(r.runtimeErrors??[]).length;
 }
 totals.missing=[...expected].filter(k=>!seen.has(k)).length;
 if(totals.missing)issues.push('Missing rows: '+totals.missing);
 if(totals.defaultRefused)issues.push('Default templates refused: '+totals.defaultRefused);
 return {totals,issues,complete:issues.length===0,humanReview:'pending'};
}
export function reviewHtml(report){
 const groups=new Map();
 for(const r of report.rows){const items=groups.get(r.id)??[];items.push(r);groups.set(r.id,items);}
 const total=report.summary.totals;
 const cards=[...groups].map(([id,rows])=>{
  const t=rows[0],panels=rows.map(r=>{
   const findings=(r.widths??[]).flatMap(w=>(w.scan?.findings??[]).filter(f=>!f.exempt).map(f=>({width:w.width,...f})));
   const labels=[...new Set(findings.map(f=>f.code))];
   const img=r.status==='rendered'&&/^[a-z0-9-]+--(?:default|light|dark)\.png$/.test(r.screenshot??'')?'<a href="'+e(r.screenshot)+'"><img loading="lazy" width="1440" height="1000" src="'+e(r.screenshot)+'" alt="'+e(t.label+' '+r.mode+' 상단 실측')+'"></a>':'';
   const cropLinks=(r.widths??[]).flatMap(w=>(w.cropEvidence?.captures??[]).filter(c=>c.status==='captured'&&/^[a-z0-9-]+--(?:default|light|dark)--\d+--crop-\d+\.png$/.test(c.screenshot??'')).map(c=>'<li><a href="'+e(c.screenshot)+'">'+w.width+'px · '+e(String(c.evidence?.cropPercent??'?'))+'% · '+e(c.locator)+'</a></li>')).join('');
   return '<article><h3>'+e(r.mode)+' · '+e(r.status)+'</h3>'+img+'<p>'+e(r.resolvedMode??'')+' · '+findings.length+'건 레이아웃 진단</p><p>'+e(labels.join(', '))+'</p>'+(cropLinks?'<details><summary>SVG 크롭 요소 캡처</summary><ul>'+cropLinks+'</ul></details>':'')+'<details><summary>실측 및 오류</summary><pre>'+e(JSON.stringify({widths:r.widths,diagnostics:r.diagnostics,runtimeErrors:r.runtimeErrors},null,2))+'</pre></details></article>';
  }).join('');
  return '<section data-id="'+e(id)+'"><h2>'+e(t.label)+' <small>'+e(id)+' · '+e(t.pageType)+'</small></h2><div class="panels">'+panels+'</div></section>';
 }).join('');
 return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>템플릿 실제 출력 감사</title><style>body{font:16px/1.6 system-ui,sans-serif;margin:24px;background:#fff;color:#222}header{max-width:1000px}section{padding:24px 0;border-top:1px solid #aaa}.panels{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:20px}article{min-width:0}img{display:block;width:100%;height:auto;border:1px solid #bbb}small{font-weight:400}pre{overflow:auto;max-height:25rem;font-size:12px}p{overflow-wrap:anywhere}</style><header><h1>기존 템플릿 전수 실제 출력</h1><p>원본 기본 모드, 명시 라이트/다크. 1440×1000 상단 캡처와 1440/390 폭 실측. 거부·실패도 남긴다. 미감 승인은 별도다.</p><p>템플릿 '+total.templates+'개 / 렌더 '+total.rendered+' / 거부 '+total.refused+' / 실패 '+total.broken+' / 레이아웃 오류 '+total.layoutErrors+' / 경고 '+total.layoutWarnings+'</p><p><a href="report.json">원본 JSON</a></p></header>'+cards+'</html>';
}
