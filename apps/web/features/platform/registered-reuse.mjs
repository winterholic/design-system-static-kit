// Existing registered destinations only, never promotion of external implementations.
const routes=Object.freeze({
 'dot-pattern':{target:'background:brand-tint-dots',kind:'page',purpose:'saas-landing',layout:'marketing-landing'},
 'grid-pattern':{target:'background:blueprint-grid-lines',kind:'page',purpose:'work-dashboard',layout:'dashboard-grid'},
 'noise-texture':{target:'background:noise-grain',kind:'page',purpose:'editorial-docs',layout:'docs-reference'},
 'animated-circular-progress-bar':{target:'purpose:feedback.circular-progress',kind:'purpose'},
 'typeahead-listbox':{target:'base-component:select-control',kind:'base'}
});
/** @param {string} preset @param {string} mode @param {number} device */
export function registeredReuse(preset,mode,device){
 if(!Object.hasOwn(routes,preset)||!['light','dark'].includes(mode)||![390,1280].includes(device))return null;
 const r=routes[/** @type {keyof typeof routes} */(preset)],common={mode,device:String(device)};
 if(r.kind==='page'&&'purpose' in r&&'layout' in r)return {target:r.target,kind:r.kind,href:'/studio/assemble?'+new URLSearchParams({...common,purpose:r.purpose,layout:r.layout,background:r.target.slice('background:'.length),step:'export'})};
 if(r.kind==='purpose')return {target:r.target,kind:r.kind,href:'/components/purpose/feedback/circular-progress?'+new URLSearchParams({...common,visual:'quiet',tab:'playground'})};
 return {target:r.target,kind:r.kind,href:'/components?'+new URLSearchParams({kind:'base-component',q:'select-control',family:'family:quiet'})};
}
