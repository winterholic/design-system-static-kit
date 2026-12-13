import {readFileSync} from 'node:fs';
import {EXTERNAL_STUDY_PRESETS,EXTERNAL_STUDY_DOMAIN_PRESETS} from '../../src/service/external-study.mjs';
import {NATIVE_STUDY_CATALOG} from '../../src/service/native-study.mjs';
import {platformEnv} from '../../src/platform/compile.mjs';
import {getPurposeFamily} from '../../src/platform/families/index.mjs';
import {NATIVE_TASK_BOARDS} from '../../tests/fixtures/native-task-boards.mjs';
import {auditCandidateRoutes} from './candidate-routing.mjs';
import {buildReviewQueue} from './review-queue.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../../docs/dev/external-materials/'+name+'.json',import.meta.url),'utf8'));
export function loadReviewQueue(){
 const routing=read('candidate-routing'),promotion=read('promotion-evidence'),quality=read('observed-quality');
 const expected=[...EXTERNAL_STUDY_PRESETS.map(id=>({key:'external:'+id,composition:false})),...NATIVE_STUDY_CATALOG.map(x=>({key:'native:'+x.id,composition:x.kind==='composition'}))];
 const env=platformEnv();
 const checked=auditCandidateRoutes(routing,expected,id=>id.startsWith('purpose:')?!!getPurposeFamily(id):env.registry.has(id));
 if(!checked.ok)throw new Error(checked.errors.join('; '));
 return {routing,promotion,quality,domains:EXTERNAL_STUDY_DOMAIN_PRESETS,boards:NATIVE_TASK_BOARDS};
}
