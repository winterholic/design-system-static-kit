// Audit-only envelope: existing public registered-basis requests are unchanged.
import {EXTENSION_TASKS,extensionTask} from '../../src/service/external-extension-tasks.mjs';
import {assembleRegisteredSurfaceStudy,REGISTERED_SURFACE_EXTENSIONS} from '../../src/service/external-registered-surface.mjs';
import {assembleRegisteredStateStudy,REGISTERED_STATE_EXTENSIONS} from '../../src/service/external-registered-state.mjs';
import {assembleRegisteredWorkspaceStudy,REGISTERED_WORKSPACE_EXTENSIONS} from '../../src/service/external-registered-workspace.mjs';
export const EXTENSION_TASK_PRESETS=Object.freeze(Object.keys(EXTENSION_TASKS));
export function renderExtensionTask(request){
 if(!request||Object.getPrototypeOf(request)!==Object.prototype||Object.keys(request).length!==3||Object.keys(request).some(k=>!['preset','task','mode'].includes(k))||!['light','dark'].includes(request.mode))throw Error('Expected closed extension task request');
 const task=extensionTask(request.preset,request.task),q={version:1,preset:request.preset,mode:request.mode,content:{basis:'registered'}};
 const render=REGISTERED_SURFACE_EXTENSIONS.includes(q.preset)?assembleRegisteredSurfaceStudy:REGISTERED_STATE_EXTENSIONS.includes(q.preset)?assembleRegisteredStateStudy:REGISTERED_WORKSPACE_EXTENSIONS.includes(q.preset)?assembleRegisteredWorkspaceStudy:null;
 if(!render)throw Error('Unsupported extension');
 const r=render(q,task.id);if(!r.ok)throw Error(JSON.stringify(r.errors));
 const v=r.value;if(v.externalStudy.registeredBasis.auditTask!==task.id||v.externalStudy.productionPromotion!==false)throw Error('Missing task scope');
 return {request:{preset:q.preset,task:task.id,mode:q.mode},task,html:v.html,standalone:v.standalone,metadata:v.externalStudy,scope:'synthetic-extension-task-audit',productionPromotion:false};
}
