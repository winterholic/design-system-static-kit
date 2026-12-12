import {assembleDesign} from '../../service/assemble-design.mjs';
import {normalizeAgentRun,agentRunPageRequest} from './agent-run-evidence.mjs';
import {AGENT_CONVERSATION_CSS} from './agent-conversation-runtime.mjs';
import {planAgentGraph} from './agent-graph-model.mjs';
import {AGENT_GRAPH_CSS} from './agent-graph-runtime.mjs';
import {workflowDraftFromRun} from './workflow-draft-model.mjs';
import {WORKFLOW_DRAFT_CSS} from './workflow-draft-runtime.mjs';
import {attachAgentConversationSource,attachAgentGraphSource,normalizeWorkflowDraftSource,editWorkflowDraftSource,attachWorkflowDraftSource} from './agent-runtime-source.generated.mjs';
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
// Internal versioned envelope: regenerate from input, not a caller-supplied independent Blueprint.
export function assembleAgentConversation(input,{mode='light'}={}){
 const data=normalizeAgentRun(input);
 const result=assembleDesign(agentRunPageRequest(input,{mode}),{include:['standalone','blueprint']});
 if(!result.ok)return result;
 const candidate=result.value.candidates[0];
 if(!candidate?.quality?.ok)throw new TypeError('Core candidate quality gate failed');
 const base=candidate.value;
 if(!base.standalone.includes('</style>')||!base.standalone.includes('</body>'))throw new TypeError('Core standalone required');
 const plan=planAgentGraph(data.steps),draft=workflowDraftFromRun(data.steps);
 const script=';(function(){const data='+safeJSON(data)+';const attached=('+attachAgentConversationSource+')(document,data);if(attached&&('+attachAgentGraphSource+')(document,data,'+safeJSON(plan)+')){const normalizeWorkflowDraft='+normalizeWorkflowDraftSource+';const editWorkflowDraft='+editWorkflowDraftSource+';('+attachWorkflowDraftSource+')(document,'+safeJSON(draft)+',{normalizeWorkflowDraft,editWorkflowDraft});}})();';
 const standalone=base.standalone.replace('</style>',()=>AGENT_CONVERSATION_CSS+AGENT_GRAPH_CSS+WORKFLOW_DRAFT_CSS+'</style>').replace('</body>',()=>'<script>'+script+'</script></body>');
 return {ok:true,value:{envelope:{version:1,mode,input:JSON.parse(JSON.stringify(input))},baseBlueprint:base.blueprint,standalone}};
}
export function replayAgentConversation(envelope){
 if(!envelope||typeof envelope!=='object'||Array.isArray(envelope)||Object.keys(envelope).length!==3||!Object.hasOwn(envelope,'input')||!Object.hasOwn(envelope,'mode')||envelope.version!==1||!['light','dark'].includes(envelope.mode))throw new TypeError('Invalid agent conversation envelope');
 return assembleAgentConversation(envelope.input,{mode:envelope.mode});
}
