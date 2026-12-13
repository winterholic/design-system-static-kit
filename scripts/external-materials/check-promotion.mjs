import {readFileSync} from 'node:fs';
import {EXTERNAL_STUDY_PRESETS} from '../../src/service/external-study.mjs';
import {auditPromotionEvidence} from './promotion-gate.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../../docs/dev/external-materials/'+name,import.meta.url),'utf8'));
const report=auditPromotionEvidence(read('promotion-evidence.json'),read('study-rights.json'),read('intake.json'),EXTERNAL_STUDY_PRESETS);
console.log(JSON.stringify(report,null,2));
if(!report.ok)process.exitCode=1;
