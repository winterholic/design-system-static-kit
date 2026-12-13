// Candidate-only reconciliation; never a production authorization or CI network verifier.
export function auditPromotionEvidence(ledger, rights, intake, presetIds) {
  const errors=[], fail=(path,reason)=>errors.push({path,reason});
  const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
  const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(x);
  const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const allowedGates={X0:['reviewed-candidate','pending'],X1:['pinned-source-only','pending'],X2:['candidate-tests','pending'],X3:['candidate-tests','pending'],X4:['review-pending','pending'],X5:['review-pending','pending'],X6:['candidate-tests','pending'],X7:['pending'],X8:['pending']};
  if(!obj(ledger)||ledger.version!==1||ledger.scope!=='candidate-evidence-only'||!Array.isArray(ledger.records)||!Array.isArray(ledger.observations))fail('ledger','invalid candidate-only evidence schema');
  if(!obj(rights)||rights.version!==1||rights.scope!=='isolated-study-only'||!Array.isArray(rights.sources))fail('rights','invalid study-only evidence');
  if(!obj(intake)||!Array.isArray(intake.sources))fail('intake','missing observed source list');
  if(!Array.isArray(presetIds)||!presetIds.length||presetIds.some(x=>!id(x))||new Set(presetIds).size!==presetIds.length)fail('presets','invalid or duplicate Core preset IDs');
  if(errors.length)return {ok:false,errors};
  const expected=new Set(presetIds), observed=new Map(), sourceById=new Map(), repos=new Map(), seen=new Set(), usedSources=new Set(), counts={candidates:0,MIT:0,'Apache-2.0':0,historicalCI:0,withoutHistoricalCI:0,productionPromoted:0};
  for(const [i,s] of intake.sources.entries()){
    if(!obj(s)||typeof s.url!=='string'||repos.has(s.url)||!sha(s.commit)||s.approved!==false){fail('intake.sources.'+i,'invalid or duplicate observed source');continue;}
    repos.set(s.url,s);
  }
  for(const [i,s] of rights.sources.entries()){
    const p='rights.sources.'+i;
    if(!obj(s)||!id(s.id)||sourceById.has(s.id)){fail(p,'invalid or duplicate rights ID');continue;}
    sourceById.set(s.id,s);
    const upstream=repos.get(s.repository);
    if(!upstream||upstream.decision==='blocked'||upstream.commit!==s.revision||upstream.license!==s.license)fail(p,'unobserved, blocked or changed upstream pin/license');
    if(!['MIT','Apache-2.0'].includes(s.license)||!sha(s.revision)||!Array.isArray(s.files)||!s.files.length||!obj(s.licenseFile)||!sha(s.licenseFile.blob)||!Array.isArray(s.noticeFiles)||!Array.isArray(s.runtimeDependencies)||s.runtimeDependencies.length||!Array.isArray(s.assets)||s.assets.length)fail(p,'invalid isolated rights closure');
    for(const f of Array.isArray(s.files)?s.files:[])if(!obj(f)||!sha(f.blob)||typeof f.upstreamPath!=='string'||typeof f.localPath!=='string')fail(p,'invalid pinned source file');
  }
  for(const [i,o] of ledger.observations.entries()){
    const p='ledger.observations.'+i;
    if(!obj(o)||!sha(o.sha)||observed.has(o.sha)||!sha(o.mergeSha)||!Number.isSafeInteger(o.pr)||o.pr<=0||!Number.isSafeInteger(o.verifyRun)||o.verifyRun<=0||!Number.isSafeInteger(o.webRun)||o.webRun<=0||o.result!=='success'||typeof o.scope!=='string'||!o.scope.includes('not production promotion')){fail(p,'invalid historical candidate CI observation');continue;}
    if(!Array.isArray(o.presetIds)||!o.presetIds.length||new Set(o.presetIds).size!==o.presetIds.length||o.presetIds.some(id=>!expected.has(id))) {fail(p+'.presetIds','invalid candidate coverage');continue;}
    if(o.evidenceKind==='per-preset-replay'){
      if(!Number.isSafeInteger(o.coreJob)||o.coreJob<=0||o.replayPassCount!==2*o.presetIds.length){fail(p,'invalid two-mode replay observation');continue;}
    }else if(o.evidenceKind!=='historical-candidate'||Object.hasOwn(o,'coreJob')||Object.hasOwn(o,'replayPassCount')){
      fail(p,'invalid observation evidence kind');continue;
    }
    observed.set(o.sha,o);
  }
  for(const [i,r] of ledger.records.entries()){
    const p='ledger.records.'+i;
    if(!obj(r)||!expected.has(r.id)||seen.has(r.id)){fail(p,'unknown or duplicate candidate');continue;}
    seen.add(r.id); counts.candidates++;
    const s=sourceById.get(r.sourceId);
    if(!s||s.license!==r.license||usedSources.has(r.sourceId))fail(p+'.sourceId','missing, reused or mismatched scoped source');
    else usedSources.add(r.sourceId);
    if(r.stage!=='isolated-candidate'||r.rightsScope!=='isolated-study-only'||r.productionPromotion!==false)fail(p,'candidate ledger cannot authorize production promotion');
    if(!obj(r.gates)||Object.keys(r.gates).length!==9||Object.entries(allowedGates).some(([k,v])=>!v.includes(r.gates[k])))fail(p+'.gates','missing or overstated X0–X8 evidence');
    if(!Array.isArray(r.blockers)||!r.blockers.length||r.blockers.some(b=>typeof b!=='string'||!b.trim()))fail(p+'.blockers','explicit unresolved promotion blockers required');
    if(r.observedCI!==null&&!observed.get(r.observedCI)?.presetIds.includes(r.id))fail(p+'.observedCI','unknown or out-of-scope historical CI reference');
    if(r.observedCI===null)counts.withoutHistoricalCI++;else counts.historicalCI++;
    if(r.license==='MIT'||r.license==='Apache-2.0')counts[r.license]++;
  }
  for(const p of expected)if(!seen.has(p))fail('presets.'+p,'missing candidate evidence');
  for(const s of sourceById.keys())if(!usedSources.has(s))fail('rights.'+s,'unreferenced scoped rights evidence');
  return {ok:errors.length===0,errors,counts};
}
