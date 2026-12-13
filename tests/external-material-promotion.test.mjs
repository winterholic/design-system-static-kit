import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditPromotionEvidence} from '../scripts/external-materials/promotion-gate.mjs';
import {EXTERNAL_STUDY_PRESETS,assembleExternalStudy} from '../src/service/external-study.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../docs/dev/external-materials/'+name,import.meta.url),'utf8'));
const ledger=read('promotion-evidence.json'),rights=read('study-rights.json'),intake=read('intake.json');
const audit=(l=ledger,r=rights,i=intake,p=EXTERNAL_STUDY_PRESETS)=>auditPromotionEvidence(l,r,i,p);
test('candidate evidence reconciles with every real Core preset and pinned source',()=>{
 const r=audit();assert.equal(r.ok,true,JSON.stringify(r.errors));
 assert.equal(r.counts.candidates,EXTERNAL_STUDY_PRESETS.length);
 assert.equal(r.counts.MIT+r.counts['Apache-2.0'],r.counts.candidates);
 assert.equal(r.counts.productionPromoted,0);
 assert.equal(r.counts.historicalCI,r.counts.candidates);
 assert.equal(r.counts.withoutHistoricalCI,0);
});
for(const [label,mutate] of [
 ['missing record',l=>l.records.pop()],
 ['duplicate record',l=>l.records.push(l.records[0])],
 ['false promotion',l=>l.records[0].productionPromotion=true],
 ['overstated gate',l=>l.records[0].gates.X8='verified'],
 ['unknown CI reference',l=>l.records[0].observedCI='0'.repeat(40)],
 ['out-of-scope CI reference',l=>{const old=l.observations.find(o=>o.evidenceKind==='historical-candidate');l.records.find(r=>!old.presetIds.includes(r.id)).observedCI=old.sha;}],
 ['missing coverage',l=>delete l.observations[0].presetIds],
 ['duplicate covered preset',l=>l.observations[0].presetIds.push(l.observations[0].presetIds[0])],
 ['unknown covered preset',l=>l.observations[0].presetIds.push('not-a-preset')],
 ['wrong replay count',l=>l.observations.find(o=>o.evidenceKind==='per-preset-replay').replayPassCount--],
 ['missing core job',l=>delete l.observations.find(o=>o.evidenceKind==='per-preset-replay').coreJob],
 ['unscoped source',l=>l.records[0].sourceId='unknown'],
 ['missing blocker',l=>l.records[0].blockers=[]],
 ['missing gate',l=>delete l.records[0].gates.X4],
 ['source license mismatch',l=>l.records[0].license='Apache-2.0'],
 ['duplicate source use',l=>l.records[2].sourceId=l.records[0].sourceId],
]){
 test('promotion gate rejects '+label,()=>{const l=structuredClone(ledger);mutate(l);assert.equal(audit(l).ok,false);});
}
test('promotion gate rejects drift and blocked upstream',()=>{
 const i=structuredClone(intake);const s=i.sources.find(s=>s.url===rights.sources[0].repository);
 s.commit='0'.repeat(40);assert.equal(audit(ledger,rights,i).ok,false);
 s.commit=rights.sources[0].revision;s.decision='blocked';assert.equal(audit(ledger,rights,i).ok,false);
});
test('promotion gate rejects runtime dependency creep and missing Core IDs',()=>{
 const r=structuredClone(rights);r.sources[0].runtimeDependencies.push('unreviewed');assert.equal(audit(ledger,r).ok,false);
 assert.equal(audit(ledger,rights,intake,[...EXTERNAL_STUDY_PRESETS,'unrecorded']).ok,false);
});
for(const row of ledger.records){
 for(const mode of ['light','dark']){
  test('real exported provenance and canonical replay: '+row.id+' '+mode,()=>{
   const source=rights.sources.find(s=>s.id===row.sourceId);
   const out=assembleExternalStudy({version:1,preset:row.id,mode});
   assert.equal(out.ok,true,JSON.stringify(out.errors));
   const v=out.value, ext=v.externalStudy;
   assert.equal(ext.status,'isolated-candidate');assert.equal(ext.preset,row.id);
   assert.equal(ext.provenance.length,1);
   assert.deepEqual(ext.provenance[0],{id:source.id,license:source.license,repository:source.repository,revision:source.revision,files:source.files.map(f=>({path:f.upstreamPath,blob:f.blob})),changes:source.changes});
   assert.ok(ext.noticeText.includes(source.repository+'/tree/'+source.revision));
   for(const f of source.files)assert.ok(ext.noticeText.includes(f.upstreamPath+' '+f.blob));
   assert.ok(v.standalone.includes('Third-party source and licenses'));
   const replay=assembleExternalStudy(v.envelope);
   assert.equal(replay.ok,true,JSON.stringify(replay.errors));assert.equal(replay.value.standalone,v.standalone);
  });
 }
}
