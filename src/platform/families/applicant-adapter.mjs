import {assembleDesign} from '../../service/assemble-design.mjs';
import {normalizeApplicantReview,planApplicantReview,applicantPageRequest} from './applicant-model.mjs';
import {APPLICANT_CSS} from './applicant-runtime.mjs';
import {applicantRuntimeSource} from './applicant-source.generated.mjs';
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function assembleApplicantReview(input,{mode='light'}={}){
 const data=normalizeApplicantReview(input),plan=planApplicantReview(data),r=assembleDesign(applicantPageRequest(data,{mode}),{include:['standalone','blueprint']});
 if(!r.ok)return r;const c=r.value.candidates[0];if(!c?.quality?.ok)throw new TypeError('Core candidate quality gate failed');
 const base=c.value;if(!base.standalone.includes('</style>')||!base.standalone.includes('</body>'))throw new TypeError('Core standalone required');
 const script=';(function(){const api='+applicantRuntimeSource+';api.attachApplicantReview(document,'+safeJSON(plan)+');})();';
 return {ok:true,value:{envelope:{version:1,mode,input:data},baseBlueprint:base.blueprint,standalone:base.standalone.replace('</style>',()=>APPLICANT_CSS+'</style>').replace('</body>',()=>'<script>'+script+'</script></body>')}};
}
export function replayApplicantReview(e){
 if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==3||!Object.hasOwn(e,'input')||!Object.hasOwn(e,'mode')||e.version!==1||!['light','dark'].includes(e.mode))throw new TypeError('Invalid applicant envelope');
 return assembleApplicantReview(e.input,{mode:e.mode});
}
