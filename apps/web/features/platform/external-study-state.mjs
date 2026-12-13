import {EXTERNAL_STUDY_PRESETS} from '@winterholic/design-system-static-kit/service';
export const STUDY_LABELS=Object.freeze({'border-beam':'Border Beam · MIT','gesture':'Gesture & Spring · Apache-2.0',"typeahead-listbox":"Typeahead Listbox · MIT","range-selection":"Range Selection · MIT","grid-navigation":"Grid Navigation · MIT","reorder-list":"Reorder List · MIT","code-comparison":"Code Comparison · MIT","terminal":"Terminal Sequence · MIT","dock":"Workspace Dock · MIT","lens":"Magnifier Lens · MIT","animated-list":"Animated Event List · MIT","scroll-progress":"Scroll Progress · MIT","number-ticker":"Number Ticker · MIT","word-rotate":"Word Rotate · MIT","typing-animation":"Typing Animation · MIT","animated-circular-progress-bar":"Circular Progress · MIT","glare-hover":"Glare Hover · MIT",'liquid-shape':'Liquid Shape · MIT',"aurora-text":"Aurora Text · MIT","line-shadow-text":"Line Shadow Text · MIT","dot-pattern":"Dot Pattern · MIT","grid-pattern":"Grid Pattern · MIT","striped-pattern":"Striped Pattern · MIT","ripple":"Ripple · MIT","orbiting-circles":"Orbiting Circles · MIT","blur-fade":"Blur Fade · MIT"});
/** @param {URLSearchParams} q @param {boolean} [output] */
export function readExternalStudy(q,output=false){
 const keys=['preset','mode','device',...(output?['part','download']:[])];
 if([...q.keys()].some(k=>!keys.includes(k))||keys.some(k=>q.getAll(k).length>1))return null;
 const preset=q.get('preset')??'',mode=q.get('mode')??'light',device=q.get('device')??'390',part=q.get('part')??'standalone',download=q.get('download')??'';
 if((preset!==''&&!EXTERNAL_STUDY_PRESETS.includes(preset))||!['light','dark'].includes(mode)||!['390','1280'].includes(device)||!['standalone','envelope','notice','manifest'].includes(part)||!['','1'].includes(download)||(output&&!preset))return null;
 return {preset,mode,device:Number(device),part,download};
}
/** @param {{preset:string,mode:string,device:number}} s @param {string} [part] @param {boolean} [download] */
export const externalStudyHref=(s,part='standalone',download=false)=>'/platform/external-study?'+new URLSearchParams({preset:s.preset,mode:s.mode,device:String(s.device),part,...(download?{download:'1'}:{})});
