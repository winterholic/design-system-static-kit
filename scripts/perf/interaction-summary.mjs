import {readFile,writeFile} from 'node:fs/promises';
const [beforePath,afterPath,out]=process.argv.slice(2);
const before=JSON.parse(await readFile(beforePath,'utf8'));
const after=JSON.parse(await readFile(afterPath,'utf8'));
const rows=['# Frontend interaction benchmark','',`Before: \`${before.commit}\` · After: \`${after.commit}\``,'','Same runner, Node and Chromium; production builds; fresh browser context per sample, warm server across samples. UI-ready time is not INP. Only settled samples count.','',
'| Scenario | Width | Action | Samples before/after | UI ready ms before → after | Core calls before → after | RSC requests before → after |','|---|---:|---|---:|---:|---:|---:|'];
for(const a of after.summary){
  const b=before.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action===a.action);
  const valid=b?.samples===b?.expected&&a.samples===a.expected;
  const pair=key=>valid?`${b[key]} → ${a[key]}`:'incomplete';
  rows.push(`| ${a.scenario} | ${a.viewport} | ${a.action} | ${b?.samples??0}/${a.samples} | ${pair('readyMs')} | ${pair('coreCalls')} | ${pair('rscRequests')} |`);
}
rows.push('',`Failed or unsettled samples: before ${before.errors.length}, after ${after.errors.length}. Missing/incomplete comparisons are not speedup claims.`);
await writeFile(out,rows.join('\n')+'\n');
if(before.errors.length||after.errors.length)process.exitCode=1;
