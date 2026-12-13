// Closed, authored quality study. Not part of released Blueprint output.
import {compileBlueprint} from '../../src/service/index.mjs';
import {TEMPLATE_QUALITY_REVISION,TEMPLATE_QUALITY_REVISIONS,qualityStudyCSS} from '../../src/styles/template-quality.mjs';
export {TEMPLATE_QUALITY_REVISION,TEMPLATE_QUALITY_REVISIONS,qualityStudyCSS};
export function compileQualityStudy(blueprint,revision){
 if(!TEMPLATE_QUALITY_REVISIONS.includes(revision))throw Error('Unregistered quality revision');
 const core=compileBlueprint(blueprint,{include:['html','manifest']});
 if(!core.ok)return core;
 const css=qualityStudyCSS(blueprint,core.value.html,revision);
 if(!css)return core;
 if(!core.value.html.includes('</style>'))throw Error('Missing compiler stylesheet');
 return {...core,value:{...core.value,html:core.value.html.replace('</style>',()=> '\n/* ' +revision+' */\n'+css+'\n</style>')}};
}
