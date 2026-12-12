import {CIVIC_LEARNING_PRESETS} from '@winterholic/design-system-static-kit/service';
export {CIVIC_LEARNING_PRESETS};
/** @param {URLSearchParams} q */
export function civicLearningSelection(q){
 const preset=q.get('preset')??'assessment',mode=q.get('mode')??'light',device=q.get('device')??'1280';
 if(!CIVIC_LEARNING_PRESETS.some(p=>p.id===preset)||!['light','dark'].includes(mode)||!['390','1280'].includes(device)||['preset','mode','device'].some(k=>q.getAll(k).length>1))return null;
 return {preset,mode,device:Number(device)};
}
/** @param {{preset:string,mode:string,device:number}} s */
export const civicLearningHref=s=>'/studio/civic-learning?'+new URLSearchParams({preset:s.preset,mode:s.mode,device:String(s.device)});
/** @param {{preset:string,mode:string}} s @param {'standalone'|'envelope'|'base-blueprint'} [part] @param {boolean} [download] */
export function civicLearningRenderHref(s,part='standalone',download=false){return '/platform/civic-learning?'+new URLSearchParams({preset:s.preset,mode:s.mode,part,...(download?{download:'1'}:{})});}
