import {EXPRESSION_PRESETS} from '@winterholic/design-system-static-kit/service';
export {EXPRESSION_PRESETS};
/** @param {URLSearchParams} q */
export function expressionSelection(q){
 const preset=q.get('preset')??'waveform',mode=q.get('mode')??'light',device=q.get('device')??'1280';
 if(!EXPRESSION_PRESETS.some(p=>p.id===preset)||!['light','dark'].includes(mode)||!['390','1280'].includes(device)||['preset','mode','device'].some(k=>q.getAll(k).length>1))return null;
 return {preset,mode,device:Number(device)};
}
/** @param {{preset:string,mode:string,device:number}} s */
export const expressionHref=s=>'/studio/expression?'+new URLSearchParams({preset:s.preset,mode:s.mode,device:String(s.device)});
/** @param {{preset:string,mode:string}} s @param {'standalone'|'envelope'|'base-blueprint'} [part] @param {boolean} [download] */
export function expressionRenderHref(s,part='standalone',download=false){return '/platform/expression?'+new URLSearchParams({preset:s.preset,mode:s.mode,part,...(download?{download:'1'}:{})});}
