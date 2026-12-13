/** Thin local agent channel: same Core results, no independent recommendation or compiler. */
import {listPlatformMaterials,getPlatformMaterial,recommendMaterials,proposeSubtokenSets,checkCompatibility,assembleDesign,listWorkspaceSpecimens, assembleWorkspaceSpecimen, assembleWorkspaceBoard,assembleExternalStudy,listNativeStudies,assembleNativeStudy} from '../src/service/index.mjs';
import {isPlain,fail,badRequest} from '../src/service/envelope.mjs';
const reads=Object.freeze({list:listPlatformMaterials,detail:getPlatformMaterial,recommend:recommendMaterials,propose:proposeSubtokenSets,compatibility:checkCompatibility,'workspaces':listWorkspaceSpecimens,'workspace-specimen':assembleWorkspaceSpecimen,'workspace-board':assembleWorkspaceBoard,'external-study':assembleExternalStudy,'native-studies':listNativeStudies,'native-study':assembleNativeStudy});
export const platformCommands=Object.freeze([...Object.keys(reads),'assemble']);
export function runPlatformCommand(command,body){
  if(!platformCommands.includes(command))return fail([badRequest('$command','지원하지 않는 플랫폼 명령입니다.',platformCommands.join(', '))]);
  if(!isPlain(body))return fail([badRequest('$args','요청은 JSON 객체여야 합니다.')]);
  if(command==='assemble'){
    const {include,...request}=body;
    // Same flat body and default include semantics as REST; agents can request compact output explicitly.
    return assembleDesign(request,include===undefined?undefined:{include});
  }
  return reads[command](body);
}
