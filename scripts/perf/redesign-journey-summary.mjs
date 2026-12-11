// Compare the whole user journey; the old build performs part of preview work
// earlier, so comparing only explicit-set-to-preview would misattribute cost.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [beforePath,afterPath,out]=process.argv.slice(2);
const [before,after]=await Promise.all([beforePath,afterPath].map(async path=>JSON.parse(await readFile(path,'utf8'))));
const steps=['palette-filter','palette-to-sets','explicit-set-to-preview','preview-to-tokens'];
const metrics=['readyMs','coreCalls','assembleDesign','rscRequests','requests'];
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const median=xs=>{const a=[...xs].sort((a,b)=>a-b);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2};
const lines=['# Whole palette journey','', 'Sum of per-action UI-ready intervals (excludes inter-step drain). Counters include each action drain. No improvement claim if final Core inputs or sample coverage differ.','', '| Width | Before / after samples | UI ready ms | Core calls | Assembly calls | RSC requests | All requests |','|---|---|---|---|---|---|---|'];
const issues=[];
for(const width of [390,1280]){
  const samples=build=>Array.from({length:build.runs},(_,i)=>{
    const rows=steps.map(action=>build.observations.find(r=>r.scenario==='palette-to-preview'&&r.viewport===width&&r.run===i+1&&r.action===action&&r.settled));
    if(rows.some(r=>!r))return null;
    const selected=rows[2].detail?.request;
    if(!selected||rows.some(r=>metrics.some(k=>!Number.isFinite(r[k]))))return null;
    return {request:canonical(selected),previewAlreadyMounted:rows[1].detail?.previewAlreadyMounted,totals:Object.fromEntries(metrics.map(k=>[k,rows.reduce((sum,r)=>sum+r[k],0)]))};
  }).filter(Boolean);
  const b=samples(before),a=samples(after);
  const complete=b.length===before.runs&&a.length===after.runs&&b.length>0&&a.length>0;
  const same=complete&&[...b,...a].every(r=>JSON.stringify(r.request)===JSON.stringify(b[0].request));
  const valid=complete&&same;
  if(!valid)issues.push(width+': incomplete sample coverage or unequal final Core requests');
  if(a.some(r=>r.previewAlreadyMounted!==false))issues.push(width+': current browse state mounted preview before selection');
  const pair=k=>valid?median(b.map(r=>r.totals[k]))+' → '+median(a.map(r=>r.totals[k])):'not comparable';
  lines.push('| '+[width,b.length+'/'+a.length,...metrics.map(pair)].join(' | ')+' |');
}
lines.push('',issues.length?'Incomplete evidence: '+issues.join('; '):'All selected requests matched and the new browse-only state avoided mounting the full preview.');
await writeFile(out,lines.join('\n')+'\n');
assert.equal(issues.length,0,issues.join('; '));
