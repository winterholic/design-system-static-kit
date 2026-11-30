import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';

const read = path => JSON.parse(fs.readFileSync(path,'utf8'));
const files = {
  baseline:'evidence/raw/baseline-linux-interactions.json',
  current:'evidence/raw/current-linux-interactions.json',
  vercel:'evidence/raw/current-vercel-interactions.json',
};
const datasets = Object.fromEntries(Object.entries(files).map(([key,path])=>[key,read(path)]));
const expectedOps = ['samePageRevisit','fastTabSwitching','search','componentDetailNavigation','paletteChanges','typographyComparison'];
const expectedViewports = ['390x844','1280x800'];
for (const [name,data] of Object.entries(datasets)) {
  assert.equal(data.rows.length,36,`${name}: expected 6 operations × 2 viewports × 3 repetitions`);
  assert.deepEqual(data.identity && data.methodology.operations,expectedOps,`${name}: operation inventory`);
  assert.deepEqual(data.methodology.viewports,expectedViewports,`${name}: viewport inventory`);
  for (const operation of expectedOps) for (const viewport of expectedViewports) {
    const rows = data.rows.filter(row=>row.operation===operation&&row.viewport===viewport);
    assert.equal(rows.length,3,`${name}: ${operation} ${viewport} repetitions`);
    assert.ok(rows.every(row=>['success','failed','unsupported'].includes(row.status)),`${name}: invalid status`);
    assert.ok(rows.every(row=>row.status!=='success'||typeof row.durationMs==='number'),`${name}: successful interaction missing duration`);
    assert.ok(rows.every(row=>row.status==='success'||Boolean(row.error)),`${name}: non-success reason missing`);
  }
}
assert.equal(datasets.baseline.identity.productSha,process.env.BASELINE_SHA);
assert.equal(datasets.current.identity.productSha,process.env.CURRENT_SHA);
const before = read('evidence/metadata/vercel-version-before.json');
const after = read('evidence/metadata/vercel-version-after.json');
const vercelVersion = datasets.vercel.identity.versionEndpoint?.body;
const sameAlias = before.gitCommitSha===after.gitCommitSha&&before.buildId===after.buildId;
const vercelSampleSha = vercelVersion?.gitCommitSha ?? 'unverified';
const vercelSampleBuildId = vercelVersion?.buildId ?? 'unverified';
const summarize = data => Object.fromEntries(expectedOps.map(operation=>{
  const rows = data.rows.filter(row=>row.operation===operation);
  const values = rows.filter(row=>row.status==='success').map(row=>row.durationMs).sort((a,b)=>a-b);
  const median = values.length ? values.length%2 ? values[(values.length-1)/2] : +((values[values.length/2-1]+values[values.length/2])/2).toFixed(2) : null;
  return [operation,{attempts:rows.length,successes:rows.filter(row=>row.status==='success').length,failures:rows.filter(row=>row.status==='failed').length,unsupported:rows.filter(row=>row.status==='unsupported').length,medianSuccessDurationMs:median,allDurationsMs:values}];
}));
const comparisons = [];
for(const operation of expectedOps) for(const viewport of expectedViewports) {
  const groups = Object.fromEntries(Object.entries(datasets).map(([name,data])=>[name,data.rows.filter(row=>row.operation===operation&&row.viewport===viewport)]));
  const medianFor = rows => {const values=rows.filter(row=>row.status==='success').map(row=>row.durationMs).sort((a,b)=>a-b);return values.length?values[Math.floor(values.length/2)]:null;};
  const baselineMs=medianFor(groups.baseline),currentMs=medianFor(groups.current),vercelMs=medianFor(groups.vercel);
  comparisons.push({operation,viewport,baselineLinuxMedianMs:baselineMs,currentLinuxMedianMs:currentMs,deltaCurrentVsBaselineMs:baselineMs==null||currentMs==null?null:+(currentMs-baselineMs).toFixed(2),vercelAliasMedianMs:vercelMs,vercelSha:vercelSampleSha,vercelBuildId:vercelSampleBuildId,deltaVercelVsBaselineLinuxMs:baselineMs==null||vercelMs==null?null:+(vercelMs-baselineMs).toFixed(2),caveat:'Vercel is measured from the same Actions Linux runner but remains a separate deployment/environment sample.'});
}
const summary = {
  schemaVersion:'1.0.0',run:{id:process.env.GH_RUN_ID,attempt:process.env.GH_RUN_ATTEMPT,baselineSha:process.env.BASELINE_SHA,currentSha:process.env.CURRENT_SHA,node:process.version,runner:'GitHub Actions ubuntu-latest'},
  vercel:{before,after,sampleSha:vercelSampleSha,sampleBuildId:vercelSampleBuildId,aliasUnchangedDuringRun:sameAlias,identityVerified:vercelSampleSha===before.gitCommitSha&&vercelSampleBuildId===before.buildId},
  coverage:Object.fromEntries(Object.entries(datasets).map(([name,data])=>[name,{identity:data.identity,results:summarize(data)}])),
  comparison:{sameLinuxBuilds:comparisons,vercelComparisonsKeepEnvironmentSeparate:true},
  previousReportUpdate:{source:'docs/dev/catalog-platform-upgrade/PERFORMANCE-AFTER-REPORT.md',description:'This follow-up adds measured interaction evidence for same-context revisit, rapid tabs, components search, multi-detail navigation, palette switching and typography comparison. Initial load, repeated scroll, and Studio continuous edit are outside this run and retain their previous coverage status.'},
  rawFiles:Object.values(files),hashes:Object.fromEntries(Object.values(files).map(path=>[path,crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex')])),
};
fs.writeFileSync('evidence/PERFORMANCE-INTERACTION-FOLLOWUP.summary.json',JSON.stringify(summary,null,2)+'\n');
const lines=['# Performance interaction follow-up summary','',`Actions run: ${summary.run.id} (attempt ${summary.run.attempt})`,`Baseline SHA: ${summary.run.baselineSha}`,`Current SHA: ${summary.run.currentSha}`,`Vercel sample SHA / Build ID: ${vercelSampleSha} / ${vercelSampleBuildId}`,`Vercel alias stable during run: ${sameAlias}`,`Node: ${process.version}`,`Runner: ${summary.run.runner}`,'','## Coverage',''];
for(const [environment,data] of Object.entries(summary.coverage)) {
  lines.push(`### ${environment} — ${data.identity.productSha} / ${data.identity.buildId}`,'',`Node ${data.identity.node}; ${data.identity.browser}; viewports ${data.identity ? expectedViewports.join(', ') : 'unknown'}; 3 repeats per interaction and viewport.`,'','| Interaction | Success | Failed | Unsupported | Median successful duration |','|---|---:|---:|---:|---:|');
  for(const [operation,result] of Object.entries(data.results)) lines.push(`| ${operation} | ${result.successes}/${result.attempts} | ${result.failures}/${result.attempts} | ${result.unsupported}/${result.attempts} | ${result.medianSuccessDurationMs??'—'} ms |`);
  lines.push('');
}
lines.push('## Comparison and limits','','The summary compares baseline and current Linux production builds under the same Actions runner. It also lists Vercel measurements separately, with that run’s `/api/version` SHA and Build ID. If the alias or per-run identity changed, do not pool those Vercel rows. Unsupported older-version features and failed interactions remain in the raw records and are excluded from success-only medians.','', 'Initial page-load, repeated-scroll, and Studio continuous-edit measurements were not repeated here; retain their prior report scope.','', 'Raw JSON SHA-256:','');
for(const [path,hash] of Object.entries(summary.hashes)) lines.push(`- ${path}: ${hash}`);
fs.writeFileSync('evidence/PERFORMANCE-INTERACTION-FOLLOWUP-REPORT.md',lines.join('\n')+'\n');
console.log(`PASS rows=108 (36 × 3 environments); all 6 interactions × 2 viewports × 3 repetitions accounted for`);
console.log(`Vercel alias stable=${sameAlias}; sample SHA=${vercelSampleSha}; Build ID=${vercelSampleBuildId}`);
for(const [name,data] of Object.entries(summary.coverage)) console.log(`${name}: ${expectedOps.map(op=>`${op} ${data.results[op].successes}/${data.results[op].attempts} success`).join('; ')}`);
