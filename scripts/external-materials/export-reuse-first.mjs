import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {REUSE_CASES} from '../../tests/fixtures/external-reuse-first.mjs';
import {renderReuseCase} from './render-reuse-first.mjs';
const root=resolve(process.argv[2]??'.qa/reuse-first');await mkdir(root,{recursive:true});
for(const c of REUSE_CASES)for(const task of c.tasks)for(const mode of ['light','dark']){
 const r=renderReuseCase(c.preset,task.id,mode),dir=resolve(root,[c.preset,task.id,mode].join('--'));await mkdir(dir,{recursive:true});
 const {registered,candidate,...evidence}=r;
 await Promise.all([writeFile(resolve(dir,'registered.html'),registered),writeFile(resolve(dir,'candidate.html'),candidate),writeFile(resolve(dir,'request.json'),JSON.stringify(evidence,null,2)+'\n')]);
}
