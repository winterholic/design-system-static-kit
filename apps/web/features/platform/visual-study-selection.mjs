import {VISUAL_STUDY_PRESETS} from '@winterholic/design-system-static-kit/service';
export {VISUAL_STUDY_PRESETS};
const known=v=>VISUAL_STUDY_PRESETS.some(p=>p.id===v);
/** @param {URLSearchParams} q */
export function visualStudySelection(q){
 if([...q.keys()].some(k=>!['left','right','mode','device'].includes(k))||['left','right','mode','device'].some(k=>q.getAll(k).length>1))return null;
 const left=q.get('left')??'family:quiet',right=q.get('right')??'family:study-swiss',mode=q.get('mode')??'light',device=q.get('device')??'1280';
 if(!known(left)||!known(right)||left===right||!['light','dark'].includes(mode)||!['390','1280'].includes(device))return null;
 return {left,right,mode,device:Number(device)};
}
/** @param {{left:string,right:string,mode:string,device:number}} s */
export const visualStudyHref=s=>'/studio/visual-study?'+new URLSearchParams({left:s.left,right:s.right,mode:s.mode,device:String(s.device)});
/** @param {string} visual @param {string} mode @param {'standalone'|'envelope'|'report'} [part] @param {boolean} [download] */
export const visualStudyRenderHref=(visual,mode,part='standalone',download=false)=>'/platform/visual-study?'+new URLSearchParams({visual,mode,part,...(download?{download:'1'}:{})});
