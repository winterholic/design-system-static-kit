// Same KPI base configuration used by each isolated native renderer.
const baseIds=Object.freeze({external:'external-study-card','native-control':'native-control-card','native-motion':'native-motion-card','native-creative':'native-creative-card'});
export function performanceTarget(name,externalIds,nativeCatalog){
 if(!Object.hasOwn(baseIds,name))throw Error('Unknown performance target: '+name);
 const presets=name==='external'?[...externalIds]:nativeCatalog.filter(x=>x.kind==='material'&&x.group===name.slice(7)).map(x=>x.id);
 if(!presets.length||new Set(presets).size!==presets.length)throw Error('Empty or duplicate target presets');
 return {name,presets,baseId:baseIds[name],native:name!=='external'};
}
export function performanceBaseRequest(mode,target){
 return {context:'dashboard',mode,density:'comfortable',styleContext:'style-context:workspace',palette:'palette:static-kit',subtokenSet:'subtoken-set:standard',typeSystem:'type-system:tech-erp',items:[{purpose:'purpose:card.kpi',visual:'family:quiet',id:target.baseId,content:{label:'Review progress',value:'82%',caption:'Completed checks'}}]};
}
