// Closed extension anchors from the candidate-routing audit. These are existing
// registered materials, NOT the research extensions or approved promotions.
const anchors=Object.freeze({
 "external:border-beam":Object.freeze(["surface:glow-glass","motion:expressive"]),
 "external:gesture":Object.freeze(["motion:expressive"]),
 "external:striped-pattern":Object.freeze(["background:blueprint-grid-lines"]),
 "external:ripple":Object.freeze(["motion:expressive"]),
 "external:blur-fade":Object.freeze(["motion:calm"]),
 "external:scroll-progress":Object.freeze(["purpose:feedback.progress"]),
 "external:number-ticker":Object.freeze(["purpose:info.counter"]),
 "external:glare-hover":Object.freeze(["surface:glow-glass"]),
 "external:code-comparison":Object.freeze(["purpose:table.diff"]),
 "external:terminal":Object.freeze(["purpose:table.log-viewer"]),
 "external:dock":Object.freeze(["purpose:navigation.bottom"]),
 "external:animated-list":Object.freeze(["purpose:card.activity","purpose:work.task-list"]),
 "external:range-selection":Object.freeze(["purpose:work.task-list"]),
 "external:grid-navigation":Object.freeze(["purpose:table.dense"]),
 "external:reorder-list":Object.freeze(["purpose:work.task-list"]),
 "external:retro-grid":Object.freeze(["background:blueprint-grid-lines"]),
 "external:progressive-blur":Object.freeze(["background:frosted-pane"]),
 "external:light-rays":Object.freeze(["background:aurora-glow-geometric"]),
 "native:cascade-select":Object.freeze(["purpose:form.grouped-select"]),
 "native:inline-edit":Object.freeze(["purpose:form.settings"]),
 "native:angle-slider":Object.freeze(["purpose:form.slider"]),
 "native:transition-panel":Object.freeze(["purpose:navigation.tabs"]),
 "native:tilt-card":Object.freeze(["purpose:card.feature","surface:soft-layered"])
});
export const REGISTERED_EXTENSION_KEYS=Object.freeze(Object.keys(anchors));
/** @param {string} key @param {string} mode @param {number} [device] */
export function registeredExtensionAnchors(key,mode,device=1280){
 if(!Object.hasOwn(anchors,key)||!['light','dark'].includes(mode)||![390,1280].includes(device))return [];
 return anchors[/** @type {keyof typeof anchors} */(key)].map(target=>{
  const [kind,id]=target.split(':');
  const common={mode,device:String(device)};
  if(kind==='purpose'){
   const [group,name]=id.split('.');
   return {target,kind,href:'/components/purpose/'+group+'/'+name+'?'+new URLSearchParams({...common,visual:'quiet',tab:'playground'})};
  }
  return {target,kind,href:'/studio/assemble?'+new URLSearchParams({...common,purpose:'saas-landing',layout:'marketing-landing',[kind]:id,step:'swap'})};
 });
}
