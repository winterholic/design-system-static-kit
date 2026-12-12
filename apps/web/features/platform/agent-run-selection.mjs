import {AGENT_RUN_PRESETS} from '@winterholic/design-system-static-kit/service';
export {AGENT_RUN_PRESETS};
/** @param {URLSearchParams} q */
export function agentSelection(q){
 const preset=q.get('preset')??'approval',mode=q.get('mode')??'light',device=q.get('device')??'1280';
 if(!AGENT_RUN_PRESETS.some(p=>p.id===preset)||!['light','dark'].includes(mode)||!['390','1280'].includes(device)||['preset','mode','device'].some(k=>q.getAll(k).length>1))return null;
 return {preset,mode,device:Number(device)};
}
/** @param {{preset:string,mode:string,device:number}} selection */
export function agentHref(selection){return '/studio/agent-runs?'+new URLSearchParams({preset:selection.preset,mode:selection.mode,device:String(selection.device)});}
/** @param {{preset:string,mode:string}} selection @param {'standalone'|'envelope'|'base-blueprint'} [part] @param {boolean} [download] */
export function agentRenderHref(selection,part='standalone',download=false){return '/platform/agent-run?'+new URLSearchParams({preset:selection.preset,mode:selection.mode,part,...(download?{download:'1'}:{})});}
