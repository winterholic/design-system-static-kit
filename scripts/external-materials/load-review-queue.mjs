import {readFileSync} from 'node:fs';
import {EXTERNAL_STUDY_PRESETS,EXTERNAL_STUDY_DOMAIN_PRESETS} from '../../src/service/external-study.mjs';
import {NATIVE_STUDY_CATALOG} from '../../src/service/native-study.mjs';
import {platformEnv} from '../../src/platform/compile.mjs';
import {getPurposeFamily} from '../../src/platform/families/index.mjs';
import {NATIVE_TASK_BOARDS} from '../../tests/fixtures/native-task-boards.mjs';
import {REUSE_CASES} from '../../tests/fixtures/external-reuse-first.mjs';
import {NEW_REVIEW_TASKS} from '../../tests/fixtures/new-review-task-pages.mjs';
import {EXTENSION_TASKS} from '../../src/service/external-extension-tasks.mjs';
import {TEXT_TRANSITION_TASKS} from '../../tests/fixtures/text-transition-overlap.mjs';
import {auditCandidateRoutes} from './candidate-routing.mjs';
import {buildReviewQueue} from './review-queue.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../../docs/dev/external-materials/'+name+'.json',import.meta.url),'utf8'));
export function loadReviewQueue(){
 const routing=read('candidate-routing'),promotion=read('promotion-evidence'),quality=read('observed-quality');
 const expected=[...EXTERNAL_STUDY_PRESETS.map(id=>({key:'external:'+id,composition:false})),...NATIVE_STUDY_CATALOG.map(x=>({key:'native:'+x.id,composition:x.kind==='composition'}))];
 const env=platformEnv();
 const checked=auditCandidateRoutes(routing,expected,id=>id.startsWith('purpose:')?!!getPurposeFamily(id):env.registry.has(id));
 if(!checked.ok)throw new Error(checked.errors.join('; '));
 return {routing,promotion,quality,domains:EXTERNAL_STUDY_DOMAIN_PRESETS,boards:NATIVE_TASK_BOARDS,verified:read('verified-candidate-evidence'),extensionObservation:read('registered-extension-observation'),reuse:REUSE_CASES.map(r=>({key:'external:'+r.preset,taskIds:r.tasks.map(t=>t.id)})),newReview:NEW_REVIEW_TASKS.map(r=>({key:r.key,taskIds:r.tasks.map(t=>t.id)})),overlap:TEXT_TRANSITION_TASKS.map(t=>t.id),externalExtensions:Object.entries(EXTENSION_TASKS).map(([id,tasks])=>({key:'external:'+id,taskIds:tasks.map(t=>t.id)}))};
}
