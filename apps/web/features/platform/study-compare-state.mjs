import {EXTERNAL_STUDY_PRESETS,NATIVE_STUDY_CATALOG} from '@winterholic/design-system-static-kit/service';
import {STUDY_CATALOG,REGISTERED_BASIS_EXTENSIONS} from './external-study-state.mjs';
// Compare only existing candidate records; never infer a new registered purpose or compile the list.
/** @typedef {{key:string,preset:string,kind:'external'|'native',label:string,group:string,rights:string,description:string}} ComparisonRecord */
/** @type {ReadonlyArray<ComparisonRecord>} */
export const COMPARISON_CATALOG=Object.freeze([
 ...STUDY_CATALOG.filter(x=>EXTERNAL_STUDY_PRESETS.includes(x.id)).map(x=>Object.freeze({key:'external:'+x.id,preset:x.id,kind:'external',label:x.label,group:x.group,rights:x.license,description:x.description})),
 ...NATIVE_STUDY_CATALOG.map((/** @type {{id:string,label:string,group:string,kind:string}} */ x)=>Object.freeze({key:'native:'+x.id,preset:x.id,kind:'native',label:x.label,group:x.group,rights:'independent',description:x.kind==='composition'?'독립 조립 견본':'독립 구현 견본'}))
]);
/** @param {string} key */
export const comparisonRecord=key=>COMPARISON_CATALOG.find(x=>x.key===key);
// Only merged registered-basis candidates.
export const NATIVE_REGISTERED_BASES=Object.freeze(['cascade-select','inline-edit','angle-slider','transition-panel','tilt-card']);
/** @param {string} key */
export function supportsRegisteredBasis(key){const r=comparisonRecord(key);return !!r&&(r.kind==='native'?NATIVE_REGISTERED_BASES.includes(r.preset):REGISTERED_BASIS_EXTENSIONS.includes(r.preset));}
/** @param {URLSearchParams} q */
export function readStudyComparison(q){
 const keys=['a','b','modeA','modeB','basisA','basisB'];
 if([...q.keys()].some(k=>!keys.includes(k))||keys.some(k=>q.getAll(k).length>1))return null;
 const a=q.get('a')??'',b=q.get('b')??'',modeA=q.get('modeA')??'light',modeB=q.get('modeB')??'light';
 if((a&&!comparisonRecord(a))||(b&&!comparisonRecord(b))||!['light','dark'].includes(modeA)||!['light','dark'].includes(modeB))return null;
 const basisA=q.get('basisA')??'',basisB=q.get('basisB')??'';
 if([basisA,basisB].some(basis=>basis!==''&&basis!=='registered')||(basisA&&!supportsRegisteredBasis(a))||(basisB&&!supportsRegisteredBasis(b)))return null;
 return {a,b,modeA,modeB,...(basisA?{basisA}:{}),...(basisB?{basisB}:{})};
}
/** @param {{a:string,b:string,modeA:string,modeB:string,basisA?:string,basisB?:string}} s */
export function comparisonHref(s){return '/studio/study-compare?'+new URLSearchParams({a:s.a,b:s.b,modeA:s.modeA,modeB:s.modeB,...(s.basisA?{basisA:s.basisA}:{}),...(s.basisB?{basisB:s.basisB}:{})});}
