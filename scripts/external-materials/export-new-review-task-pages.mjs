import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {NEW_REVIEW_TASKS} from '../../tests/fixtures/new-review-task-pages.mjs';
import {renderNewReviewTask} from './render-new-review-task.mjs';
const root=resolve(process.argv[2]??'.qa/new-review-pages');await mkdir(root,{recursive:true});
for(const row of NEW_REVIEW_TASKS)for(const task of row.tasks)for(const mode of ['light','dark']){
 const r=renderNewReviewTask({key:row.key,task:task.id,mode}),dir=resolve(root,[row.source,row.preset,task.id,mode].join('--'));await mkdir(dir,{recursive:true});
 const {registered,candidate,html,...evidence}=r;await Promise.all([writeFile(resolve(dir,'registered.html'),registered),writeFile(resolve(dir,'candidate.html'),candidate),writeFile(resolve(dir,'request.json'),JSON.stringify(evidence,null,2)+'\n'),writeFile(resolve(dir,'NOTICE.txt'),r.noticeText)]);
}
