import {readFile,writeFile} from 'node:fs/promises';
const [beforePath,afterPath,out]=process.argv.slice(2);
const before=JSON.parse(await readFile(beforePath,'utf8'));
const after=JSON.parse(await readFile(afterPath,'utf8'));
const rows=['# Frontend interaction benchmark','',`Before: \`${before.commit}\` · After: \`${after.commit}\``,'','Same runner, Node and Chromium; production builds; fresh browser context per sample, warm server across samples. UI-ready time is not INP. Only settled samples count.','',
'| Scenario | Width | Action | Samples before/after | UI ready ms before → after | Core calls before → after | RSC requests before → after |','|---|---:|---|---:|---:|---:|---:|'];
for(const a of after.summary){
  const b=before.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action===a.action);
  const valid=Boolean(b&&b.samples===b.expected&&a.samples===a.expected);
  const pair=key=>valid?`${b[key]} → ${a[key]}`:'incomplete';
  rows.push(`| ${a.scenario} | ${a.viewport} | ${a.action} | ${b?.samples??0}/${a.samples} | ${pair('readyMs')} | ${pair('coreCalls')} | ${pair('rscRequests')} |`);
}
rows.push('', '## Renderer work', '', 'Chromium CDP metrics are interval deltas (ms/count) except heap, nodes and documents, which are end-of-step snapshots. Missing counters, including resets during navigation, are not zero.', '',
'| Scenario | Width | Action | Task ms | Script ms | Layout ms | Style ms | Heap bytes | Nodes |',
'|---|---:|---|---:|---:|---:|---:|---:|---:|');
for(const a of after.summary){
  const b=before.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action===a.action);
  const valid=Boolean(b&&b.samples===b.expected&&a.samples===a.expected);
  const pair=key=>valid&&Number.isFinite(b?.renderer?.[key])&&Number.isFinite(a.renderer?.[key])?`${b.renderer[key]} → ${a.renderer[key]}`:'not comparable';
  rows.push(`| ${a.scenario} | ${a.viewport} | ${a.action} | ${pair('TaskDurationMs')} | ${pair('ScriptDurationMs')} | ${pair('LayoutDurationMs')} | ${pair('RecalcStyleDurationMs')} | ${pair('JSHeapUsedSize')} | ${pair('Nodes')} |`);
}
rows.push('', '## Document scroll probe', '', 'Reversible document scrolling after the existing scenario actions, using requestAnimationFrame intervals. This is not device FPS or native touch performance. Both sides must have complete scroll samples; compare distance before interpreting timing.', '',
'| Scenario | Width | Scroll samples before/after | Distance px | p95 frame ms | Frames >33.34 ms | Worst frame ms |',
'|---|---:|---:|---:|---:|---:|---:|');
for(const a of after.summary.filter(row=>row.action==='document-scroll')){
  const b=before.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action===a.action);
  const valid=Boolean(b&&b.scroll?.samples===b.expected&&a.scroll?.samples===a.expected);
  const pair=key=>valid&&Number.isFinite(b?.scroll?.[key])&&Number.isFinite(a.scroll?.[key])?`${b.scroll[key]} → ${a.scroll[key]}`:'not comparable';
  rows.push(`| ${a.scenario} | ${a.viewport} | ${b?.scroll?.samples??0}/${a.scroll?.samples??0} | ${pair('distancePx')} | ${pair('p95FrameMs')} | ${pair('slowFrames')} | ${pair('maxFrameMs')} |`);
}
rows.push('',`Failed or unsettled samples: before ${before.errors.length}, after ${after.errors.length}. Missing/incomplete comparisons are not speedup claims.`);
await writeFile(out,rows.join('\n')+'\n');
if(before.errors.length||after.errors.length)process.exitCode=1;
