import {assembleDesign,compileBlueprint} from '../../service/index.mjs';
import {normalizeIdeWorkspace,idePageRequest} from './ide-workspace-model.mjs';
import {attachIdeWorkspace,IDE_WORKSPACE_CSS} from './ide-workspace-runtime.mjs';
import {attachWorkspaceSplit,attachWorkspaceTabs,WORKSPACE_LAYOUT_CSS} from './workspace-layout-runtime.mjs';
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
function enhance(html,bindings){
 if(!html.includes('</style>')||!html.includes('</body>'))throw new TypeError('Standalone Core document required');
 const script=';(function(){const attachWorkspaceSplit='+attachWorkspaceSplit.toString()+';const attachWorkspaceTabs='+attachWorkspaceTabs.toString()+';('+attachIdeWorkspace.toString()+')(document,'+safeJSON(bindings)+',{attachWorkspaceSplit,attachWorkspaceTabs});})();';
 return html.replace('</style>',()=>WORKSPACE_LAYOUT_CSS+IDE_WORKSPACE_CSS+'</style>').replace('</body>',()=>'<script>'+script+'</script></body>');
}
// An internal extension envelope, not a standard public Blueprint. The base
// page replays with Core; the binding envelope replays the enhanced document.
export function assembleIdeWorkspace(input,options={}){
 const bindings=normalizeIdeWorkspace(input);
 const result=assembleDesign(idePageRequest(input,options),{include:['standalone','blueprint']});
 if(!result.ok)return result;
 const base=result.value.candidates[0].value;
 return {ok:true,value:{baseBlueprint:base.blueprint,bindings,standalone:enhance(base.standalone,bindings)}};
}
export function replayIdeWorkspace(value){
 const b=value.bindings;
 const bindings=normalizeIdeWorkspace({title:b.title,files:b.files,selected:b.selected,logs:b.logs});
 if(JSON.stringify(bindings)!==JSON.stringify(b))throw new TypeError('Binding envelope mismatch');
 const r=compileBlueprint(value.baseBlueprint,{include:['html']});
 if(!r.ok)return r;
 return {ok:true,value:{standalone:enhance(r.value.html,bindings)}};
}
