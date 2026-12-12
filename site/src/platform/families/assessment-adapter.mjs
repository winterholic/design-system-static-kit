import {assembleDesign} from '../../service/assemble-design.mjs';
import {normalizeAssessment,assessmentPageRequest} from './assessment-model.mjs';
import {ASSESSMENT_CSS} from './assessment-runtime.mjs';
import {assessmentRuntimeSource} from './assessment-source.generated.mjs';
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function assembleAssessment(input,{mode='light'}={}){
 const data=normalizeAssessment(input),r=assembleDesign(assessmentPageRequest(data,{mode}),{include:['standalone','blueprint']});
 if(!r.ok)return r;const c=r.value.candidates[0];if(!c?.quality?.ok)throw new TypeError('Core candidate quality gate failed');
 const base=c.value;if(!base.standalone.includes('</style>')||!base.standalone.includes('</body>'))throw new TypeError('Core standalone required');
 const script=';(function(){const api='+assessmentRuntimeSource+';api.attachAssessment(document,'+safeJSON(data)+',{...api,mode:'+safeJSON(mode)+'});})();';
 return {ok:true,value:{envelope:{version:1,mode,input:data},baseBlueprint:base.blueprint,standalone:base.standalone.replace('</style>',()=>ASSESSMENT_CSS+'</style>').replace('</body>',()=>'<script>'+script+'</script></body>')}};
}
export function replayAssessment(e){
 if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==3||!Object.hasOwn(e,'input')||!Object.hasOwn(e,'mode')||e.version!==1||!['light','dark'].includes(e.mode))throw new TypeError('Invalid assessment envelope');
 return assembleAssessment(e.input,{mode:e.mode});
}
