import {readFile,writeFile} from 'node:fs/promises';
const [beforePath,afterPath,out]=process.argv.slice(2);
const before=JSON.parse(await readFile(beforePath,'utf8'));
const after=JSON.parse(await readFile(afterPath,'utf8'));
if((before.profile??'standard')!==(after.profile??'standard'))throw Error('Cannot compare different performance profiles');
const rows=['# Frontend interaction benchmark','',`Before: \`${before.commit}\` · After: \`${after.commit}\``,'',`Profile: ${after.profile??'standard'}.`,'','Same runner, Node and Chromium; production builds; fresh browser context per sample, warm server across samples. UI-ready time is not INP. Only network-settled samples count for request and renderer comparisons; scroll frame intervals are independent.','',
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
rows.push('', '## Document scroll probe', '', 'Reversible document scrolling after the existing scenario actions, using requestAnimationFrame intervals. This is not device FPS or native touch performance. Both sides must have complete frame samples; compare distance before interpreting timing. Network drain failures remain CI errors and are reported separately.', '',
'| Scenario | Width | Scroll samples before/after | Network settled before/after | Distance px | p95 frame ms | Frames >33.34 ms | Worst frame ms |',
'|---|---:|---:|---:|---:|---:|---:|---:|');
for(const a of after.summary.filter(row=>row.action==='document-scroll')){
  const b=before.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action===a.action);
  const valid=Boolean(b&&b.scroll?.samples===b.expected&&a.scroll?.samples===a.expected);
  const pair=key=>valid&&Number.isFinite(b?.scroll?.[key])&&Number.isFinite(a.scroll?.[key])?`${b.scroll[key]} → ${a.scroll[key]}`:'not comparable';
  rows.push(`| ${a.scenario} | ${a.viewport} | ${b?.scroll?.samples??0}/${a.scroll?.samples??0} | ${b?.scroll?.networkSettledSamples??'—'}/${a.scroll?.networkSettledSamples??'—'} | ${pair('distancePx')} | ${pair('p95FrameMs')} | ${pair('slowFrames')} | ${pair('maxFrameMs')} |`);
}
rows.push('', '## Directional scroll and entry timing', '', 'Down/up frame intervals are measured separately; compare actual distance and range before interpreting. Mobile CPU 4x is a Chromium simulation, not real-device performance. TTFB and DOMContentLoaded are navigation observations, not hydration isolation.', '',
'| Scenario | Width | Range px | Down p95 ms | Up p95 ms | Down >33.34 ms | Up >33.34 ms | TTFB ms | DCL ms |',
'|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for(const a of after.summary.filter(row=>row.action==='document-scroll')){
  const b=before.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action===a.action);
  const ae=after.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action==='entry');
  const be=before.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action==='entry');
  const pair=(x,y,key,valid)=>valid&&Number.isFinite(x?.[key])&&Number.isFinite(y?.[key])?`${Math.round(x[key]*100)/100} → ${Math.round(y[key]*100)/100}`:'not comparable';
  const valid=b?.scroll?.samples===b?.expected&&a.scroll?.samples===a.expected;
  const navValid=be?.samples===be?.expected&&ae?.samples===ae?.expected;
  rows.push(`| ${a.scenario} | ${a.viewport} | ${pair(b?.scroll,a.scroll,'rangePx',valid)} | ${pair(b?.scroll,a.scroll,'downP95FrameMs',valid)} | ${pair(b?.scroll,a.scroll,'upP95FrameMs',valid)} | ${pair(b?.scroll,a.scroll,'downSlowFrames',valid)} | ${pair(b?.scroll,a.scroll,'upSlowFrames',valid)} | ${pair(be?.navigation,ae?.navigation,'ttfb',navValid)} | ${pair(be?.navigation,ae?.navigation,'domContentLoaded',navValid)} |`);
}
rows.push('', '## Current-only scenarios', '', 'New routes with no matching historical baseline. These are absolute measurements, not improvement claims.', '',
'| Scenario | Width | Action | Samples | UI ready ms | Task ms | Heap bytes | Scroll p95 ms | Network-settled scroll samples |',
'|---|---:|---|---:|---:|---:|---:|---:|---:|');
for(const a of after.summary.filter(a=>!before.summary.some(b=>b.scenario===a.scenario&&b.viewport===a.viewport&&b.action===a.action))){
  const metric=value=>Number.isFinite(value)?String(value):'unavailable';
  const complete=a.samples===a.expected;
  rows.push(`| ${a.scenario} | ${a.viewport} | ${a.action} | ${a.samples}/${a.expected} | ${metric(complete?a.readyMs:undefined)} | ${metric(complete?a.renderer?.TaskDurationMs:undefined)} | ${metric(complete?a.renderer?.JSHeapUsedSize:undefined)} | ${metric(a.scroll?.samples===a.expected?a.scroll?.p95FrameMs:undefined)} | ${metric(a.scroll?.networkSettledSamples)} |`);
}
rows.push('', '## Entry resource evidence', '', 'Same-origin Resource Timing entries observed through entry network drain; not total build size or isolated hydration cost. Cached transfers may be zero; unknown sizes are omitted.', '',
'| Scenario | Width | Build | Samples | JS requests | JS transfer bytes | JS decoded bytes | CSS transfer bytes | SVG transfer bytes |',
'|---|---:|---|---:|---:|---:|---:|---:|---:|');
for(const [label,build] of [['before',before],['after',after]])for(const a of build.summary.filter(row=>row.action==='entry')){
  const metric=key=>a.samples===a.expected&&Number.isFinite(a.resources?.[key])?String(a.resources[key]):'unavailable';
  rows.push(`| ${a.scenario} | ${a.viewport} | ${label} | ${a.samples}/${a.expected} | ${metric('scriptRequests')} | ${metric('scriptTransferBytes')} | ${metric('scriptDecodedBytes')} | ${metric('cssTransferBytes')} | ${metric('svgTransferBytes')} |`);
}
rows.push('', '## Catalog round-trip retention', '', 'Two consecutive intervals of three category round trips in the same browser context, with forced Chromium GC at each checkpoint. The second interval distinguishes further growth from initial cache warm-up. This diagnostic is not peak memory, process RSS, or proof of a leak.', '',
'| Scenario | Width | Build | Interval | Samples | Heap bytes before → after | Heap delta bytes | Documents delta | Nodes delta | JS listeners delta |',
'|---|---:|---|---|---:|---:|---:|---:|---:|---:|');
for(const [label,build] of [['before',before],['after',after]])for(const a of build.summary.filter(row=>row.action.startsWith('catalog-roundtrip'))){
  const metric=(part,key)=>a.samples===a.expected&&Number.isFinite(a.retention?.[part]?.[key])?String(a.retention[part][key]):'unavailable';
  rows.push(`| ${a.scenario} | ${a.viewport} | ${label} | ${a.action} | ${a.samples}/${a.expected} | ${metric('before','heapBytes')} → ${metric('after','heapBytes')} | ${metric('delta','heapBytes')} | ${metric('delta','documents')} | ${metric('delta','nodes')} | ${metric('delta','jsEventListeners')} |`);
}
rows.push('', '## SVG request counts', '', '| Scenario | Width | Action | Before → After |', '|---|---:|---|---:|');
for(const a of after.summary){
  const b=before.summary.find(x=>x.scenario===a.scenario&&x.viewport===a.viewport&&x.action===a.action);
  const valid=b&&b.samples===b.expected&&a.samples===a.expected&&Number.isFinite(b.svgRequests)&&Number.isFinite(a.svgRequests);
  rows.push(`| ${a.scenario} | ${a.viewport} | ${a.action} | ${valid?`${b.svgRequests} → ${a.svgRequests}`:'not comparable'} |`);
}
rows.push('',`Failed or unsettled samples: before ${before.errors.length}, after ${after.errors.length}. Missing/incomplete comparisons are not speedup claims.`);
await writeFile(out,rows.join('\n')+'\n');
if(before.errors.length||after.errors.length)process.exitCode=1;
