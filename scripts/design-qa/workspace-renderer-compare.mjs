import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {compareReports} from './template-audit-compare.mjs';
const root=resolve(process.argv[2]??'.qa/workspace-output');
const read=async phase=>JSON.parse(await readFile(resolve(root,phase,'report.json'),'utf8'));
const [before,after]=await Promise.all([read('baseline'),read('candidate')]);
const adapt=r=>({...r,rows:r.rows.map(x=>({...x,id:x.key,mode:'fixed'})),summary:{totals:r.summary}});
const diff=compareReports(adapt(before),adapt(after));
const raw={};for(const phase of ['baseline','candidate'])for(const r of (phase==='baseline'?before:after).rows)for(const w of r.widths)for(const f of w.scan.findings??[]){if(f.exempt||f.severity!=='error')continue;const k=r.kind+':'+r.id.split(':')[0]+':'+w.width+':'+f.code;const v=raw[k]??={baseline:0,candidate:0};v[phase]++;}
const comparison={revision:after.revision,baseline:before.summary,candidate:after.summary,byGroupWidthCode:raw,regressions:diff.regressions,worsened:diff.worsened,resolved:diff.resolved,statusChanges:diff.statusChanges,eligible:before.summary.complete&&after.summary.complete&&!after.summary.boardBoundaryFailures&&!after.summary.overflow&&!diff.regressions.length&&!diff.worsened.length&&!diff.statusChanges.length,humanReview:'pending',promotion:'not-approved'};
await writeFile(resolve(root,'comparison.json'),JSON.stringify(comparison,null,2)+'\n');
console.log('WORKSPACE_STUDY '+JSON.stringify({eligible:comparison.eligible,baseline:before.summary,candidate:after.summary,newFindings:diff.regressions.length,resolved:diff.resolved.length,worsened:diff.worsened.length,byGroupWidthCode:raw}));
if(!before.summary.complete||!after.summary.complete||after.summary.boardBoundaryFailures)process.exitCode=1;
