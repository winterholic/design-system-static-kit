import {assembleDesign} from '../../service/assemble-design.mjs';
import {normalizeTimeline,planTimeline,timelinePageRequest} from './timeline-model.mjs';
import {TIMELINE_CSS} from './timeline-runtime.mjs';
import {attachTimelineSource} from './timeline-source.generated.mjs';
import {TIMELINE_EDITOR_CSS} from './timeline-editor.mjs';
import {timelineEditorFactorySource} from './timeline-editor-source.generated.mjs';
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function assembleTimeline(input,{mode='light'}={}){
 const data=normalizeTimeline(input),plan=planTimeline(data),r=assembleDesign(timelinePageRequest(data,{mode}),{include:['standalone','blueprint']});
 if(!r.ok)return r;const c=r.value.candidates[0];if(!c?.quality?.ok)throw new TypeError('Core candidate quality gate failed');
 const base=c.value;if(!base.standalone.includes('</style>')||!base.standalone.includes('</body>'))throw new TypeError('Core standalone required');
 const script=';(function(){if(('+attachTimelineSource+')(document,'+safeJSON(plan)+')){const api='+timelineEditorFactorySource+';api.attachTimelineEditor(document,'+safeJSON(data)+',{...api,mode:'+safeJSON(mode)+'});}})();';
 return {ok:true,value:{envelope:{version:1,mode,input:data},baseBlueprint:base.blueprint,standalone:base.standalone.replace('</style>',()=>TIMELINE_CSS+TIMELINE_EDITOR_CSS+'</style>').replace('</body>',()=>'<script>'+script+'</script></body>')}};
}
export function replayTimeline(e){
 if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==3||!Object.hasOwn(e,'mode')||!Object.hasOwn(e,'input')||e.version!==1||!['light','dark'].includes(e.mode))throw new TypeError('Invalid timeline envelope');
 return assembleTimeline(e.input,{mode:e.mode});
}
