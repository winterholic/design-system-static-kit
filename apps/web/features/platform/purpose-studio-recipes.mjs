import {readCQ,cqHref,registeredExampleCQ,topbarLandingExampleCQ,drawerLandingExampleCQ,sidebarDashboardExampleCQ,collapsibleSidebarSettingsExampleCQ,bottomMobileExampleCQ} from './purpose-handoff.mjs';

// Prior actual Core audit: 365315d8 / Actions 48494895548.
// These are explicit trial configurations, not pre-approved current compatibility.
export const PURPOSE_STUDIO_RECIPES=Object.freeze([
  {
    "id": "purpose:button.fab",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:shell-action"
  },
  {
    "id": "purpose:card.selection",
    "visual": "bold",
    "configuration": "default",
    "placement": "commerce:commerce-detail:info"
  },
  {
    "id": "purpose:form.group",
    "visual": "soft",
    "configuration": "registered-example",
    "placement": "work-dashboard:dashboard-grid:insights"
  },
  {
    "id": "purpose:navigation.bottom",
    "visual": "soft",
    "configuration": "shell-example",
    "placement": "work-dashboard:mobile-navigation:shell-bottom"
  },
  {
    "id": "purpose:navigation.collapsible-sidebar",
    "visual": "soft",
    "configuration": "shell-example",
    "placement": "work-dashboard:admin-settings:shell-aside"
  },
  {
    "id": "purpose:navigation.command-menu",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:admin-settings:panels"
  },
  {
    "id": "purpose:navigation.context-menu",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:admin-settings:panels"
  },
  {
    "id": "purpose:navigation.drawer",
    "visual": "soft",
    "configuration": "shell-example",
    "placement": "saas-landing:marketing-landing:shell-drawer"
  },
  {
    "id": "purpose:navigation.sidebar",
    "visual": "soft",
    "configuration": "shell-example",
    "placement": "work-dashboard:dashboard-grid:shell-aside"
  },
  {
    "id": "purpose:navigation.tabs",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:admin-settings:panels"
  },
  {
    "id": "purpose:navigation.topbar",
    "visual": "soft",
    "configuration": "shell-example",
    "placement": "saas-landing:marketing-landing:shell-header"
  },
  {
    "id": "purpose:overlay.contextual-help",
    "visual": "soft",
    "configuration": "default",
    "placement": "saas-landing:marketing-landing:sections"
  },
  {
    "id": "purpose:overlay.drawer",
    "visual": "soft",
    "configuration": "default",
    "placement": "saas-landing:marketing-landing:sections"
  },
  {
    "id": "purpose:overlay.dropdown-menu",
    "visual": "soft",
    "configuration": "default",
    "placement": "saas-landing:marketing-landing:sections"
  },
  {
    "id": "purpose:overlay.popover",
    "visual": "soft",
    "configuration": "default",
    "placement": "saas-landing:marketing-landing:sections"
  },
  {
    "id": "purpose:table.analytic",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:detail"
  },
  {
    "id": "purpose:table.business",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:detail"
  },
  {
    "id": "purpose:table.dense",
    "visual": "quiet",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:detail"
  },
  {
    "id": "purpose:table.expandable",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:detail"
  },
  {
    "id": "purpose:table.filterable",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:detail"
  },
  {
    "id": "purpose:table.grouped",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:detail"
  },
  {
    "id": "purpose:table.log-viewer",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:detail"
  },
  {
    "id": "purpose:work.audit-log",
    "visual": "soft",
    "configuration": "default",
    "placement": "work-dashboard:dashboard-grid:insights"
  }
].map(recipe=>Object.freeze(recipe)));
const shellExamples={
 'purpose:navigation.topbar':topbarLandingExampleCQ,
 'purpose:navigation.drawer':drawerLandingExampleCQ,
 'purpose:navigation.sidebar':sidebarDashboardExampleCQ,
 'purpose:navigation.collapsible-sidebar':collapsibleSidebarSettingsExampleCQ,
 'purpose:navigation.bottom':bottomMobileExampleCQ,
};
/** @param {URLSearchParams} query */
export function purposeRecipeSelection(query){
 const keys=['family','mode','device'];
 if([...query.keys()].some(k=>!keys.includes(k))||keys.some(k=>query.getAll(k).length>1))return null;
 const recipe=PURPOSE_STUDIO_RECIPES.find(r=>r.id===(query.get('family')??PURPOSE_STUDIO_RECIPES[0].id));
 const mode=query.get('mode')??'light',device=query.get('device')??'1280';
 if(!recipe||!['light','dark'].includes(mode)||!['1280','390'].includes(device))return null;
 return {recipe,mode:/** @type {'light'|'dark'} */(mode),device:Number(device)};
}
/** @param {NonNullable<ReturnType<typeof purposeRecipeSelection>>} selection */
export const purposeRecipeHref=({recipe,mode,device})=>'/studio/purpose-recipes?'+new URLSearchParams({family:recipe.id,mode,device:String(device)});
/** @param {import('./types').PurposeFamily} family @param {NonNullable<ReturnType<typeof purposeRecipeSelection>>} selection @param {import('./purpose-handoff.mjs').CQRegistry} registry */
export function purposeRecipeInput(family,selection,registry){
 const {recipe,mode,device}=selection;
 if(family.id!==recipe.id||!registry.visuals.includes('family:'+recipe.visual))return null;
 let cq=readCQ({visual:recipe.visual,mode,device:String(device),placement:recipe.placement},family,registry);
 if(recipe.configuration==='registered-example')cq=registeredExampleCQ(family,cq);
 if(recipe.configuration==='shell-example'){
  const apply=shellExamples[recipe.id];
  if(!apply)return null;
  cq=apply(cq);
 }
 if(cq.placement!==recipe.placement||cq.visual!==recipe.visual)return null;
 const [group,name]=recipe.id.slice('purpose:'.length).split('.');
 return {cq,detailHref:cqHref('/components/purpose/'+group+'/'+name,family,cq)};
}
