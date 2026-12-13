import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {EXTERNAL_STUDY_PRESETS} from '../src/service/external-study.mjs';
import {lifecycleMatrix} from '../scripts/design-qa/external-lifecycle-plan.mjs';
import {checkObservedQuality} from '../scripts/external-materials/observed-quality.mjs';
const e=()=>JSON.parse(readFileSync(new URL('../docs/dev/external-materials/observed-quality.json',import.meta.url),'utf8'));
const check=r=>checkObservedQuality(r,EXTERNAL_STUDY_PRESETS,lifecycleMatrix().map(c=>c.key));
test('historical observation index covers real external study IDs and lifecycle keys without promotion',()=>{const r=check(e());assert.equal(r.ok,true,r.errors.join('; '));assert.equal(r.productionPromotion,false);});
test('observation index refuses missing, duplicate, incoherent or misrepresented records',()=>{for(const mutate of [r=>r.productionPromotion=true,r=>r.performance.rows.pop(),r=>r.performance.rows.push(r.performance.rows[0]),r=>r.performance.samples=863,r=>r.performance.reportSha256='x',r=>r.performance.rows[0].medianPairedDelta.compileMs=null,r=>r.retention.rows.pop(),r=>r.retention.measuredCycles=1439,r=>r.retention.rows[0].heapDeltaBytes.activeMinusEmpty=999]){const r=e();mutate(r);assert.equal(check(r).ok,false);}});
