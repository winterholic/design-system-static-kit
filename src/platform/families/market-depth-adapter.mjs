import {assembleDesign} from '../../service/assemble-design.mjs';
import {normalizeMarketDepth,planMarketDepth,marketDepthPageRequest} from './market-depth-model.mjs';
import {MARKET_DEPTH_CSS} from './market-depth-runtime.mjs';
import {marketDepthRuntimeSource} from './market-depth-source.generated.mjs';
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function assembleMarketDepth(input,{mode='light'}={}){
 const data=normalizeMarketDepth(input),plan=planMarketDepth(data),r=assembleDesign(marketDepthPageRequest(data,{mode}),{include:['standalone','blueprint']});
 if(!r.ok)return r;const c=r.value.candidates[0];if(!c?.quality?.ok)throw new TypeError('Core candidate quality gate failed');
 const base=c.value;if(!base.standalone.includes('</style>')||!base.standalone.includes('</body>'))throw new TypeError('Core standalone required');
 const script=';(function(){const api='+marketDepthRuntimeSource+';api.attachMarketDepth(document,'+safeJSON(plan)+','+safeJSON(data)+',api);})();';
 return {ok:true,value:{envelope:{version:1,mode,input:data},baseBlueprint:base.blueprint,standalone:base.standalone.replace('</style>',()=>MARKET_DEPTH_CSS+'</style>').replace('</body>',()=>'<script>'+script+'</script></body>')}};
}
export function replayMarketDepth(e){
 if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==3||!Object.hasOwn(e,'input')||!Object.hasOwn(e,'mode')||e.version!==1||!['light','dark'].includes(e.mode))throw new TypeError('Invalid market depth envelope');
 return assembleMarketDepth(e.input,{mode:e.mode});
}
