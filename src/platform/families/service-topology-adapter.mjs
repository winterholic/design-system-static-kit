import {assembleDesign} from '../../service/assemble-design.mjs';
import {normalizeServiceTopology,planServiceTopology,serviceTopologyRequest} from './service-topology-model.mjs';
import {SERVICE_TOPOLOGY_CSS} from './service-topology-runtime.mjs';
import {attachServiceTopologySource} from './service-topology-source.generated.mjs';
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function assembleServiceTopology(input,{mode='light'}={}){
 const data=normalizeServiceTopology(input),plan=planServiceTopology(data);
 const r=assembleDesign(serviceTopologyRequest(data,{mode}),{include:['standalone','blueprint']});
 if(!r.ok)return r;
 const c=r.value.candidates[0];if(!c?.quality?.ok)throw new TypeError('Core candidate quality gate failed');
 const base=c.value,script=';('+attachServiceTopologySource+')(document,'+safeJSON(data)+','+safeJSON(plan)+');';
 if(!base.standalone.includes('</style>')||!base.standalone.includes('</body>'))throw new TypeError('Core standalone required');
 return {ok:true,value:{envelope:{version:1,mode,input:data},baseBlueprint:base.blueprint,standalone:base.standalone.replace('</style>',()=>SERVICE_TOPOLOGY_CSS+'</style>').replace('</body>',()=>'<script>'+script+'</script></body>')}};
}
export function replayServiceTopology(e){
 if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==3||!Object.hasOwn(e,'input')||!Object.hasOwn(e,'mode')||e.version!==1||!['light','dark'].includes(e.mode))throw new TypeError('Invalid topology envelope');
 return assembleServiceTopology(e.input,{mode:e.mode});
}
