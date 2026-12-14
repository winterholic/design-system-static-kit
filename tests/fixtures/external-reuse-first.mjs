// Closed task fixtures for existing registry IDs. No imported component or new public ID.
const landing=(title,body)=>({purpose:'saas-landing',pattern:'marketing-landing',content:{title,hero:{title,body},features:[{title:'Overview',body:'Review the scope.'},{title:'Next steps',body:'Choose a suitable option.'}]}});
const dashboard=(title,labels)=>({purpose:'work-dashboard',pattern:'dashboard-grid',content:{title,kpis:labels.map((label,i)=>({label,value:String(20+i*15)}))}});
const docs=(title,section,body)=>({purpose:'editorial-docs',pattern:'docs-reference',content:{title,sections:[{title:section,body}]}});
const task=(id,request)=>({id,request});
export const REUSE_CASES=[
 {preset:'dot-pattern',target:'background:brand-tint-dots',kind:'page',tasks:[task('onboarding',landing('New workspace','Explore a guided setup.')),task('product-overview',landing('Product overview','Compare the included features.'))]},
 {preset:'grid-pattern',target:'background:blueprint-grid-lines',kind:'page',tasks:[task('service-health',dashboard('Service health',['Healthy','Pending'])),task('inventory-review',dashboard('Inventory review',['Available','Reserved']))]},
 {preset:'noise-texture',target:'background:noise-grain',kind:'page',tasks:[task('release-notes',docs('Release notes','Changes','Review the new version and compatibility.')),task('help-reference',docs('Help reference','Setup','Follow the documented setup steps.'))]},
 {preset:'animated-circular-progress-bar',target:'purpose:feedback.circular-progress',kind:'purpose',tasks:[task('upload-progress',{label:'Upload progress',value:40}),task('sync-progress',{label:'Sync progress',value:85})]},
 {preset:'typeahead-listbox',target:'base-component:select-control',kind:'base',tasks:[
 task('region-select',{id:'reuse-region',label:'Region',options:[{value:'seoul',label:'Seoul'},{value:'busan',label:'Busan'},{value:'busan-old',label:'Busan archived',disabled:true},{value:'jeju',label:'Jeju'}],query:'bus',expected:'busan'}),
 task('service-select',{id:'reuse-service',label:'Service',options:[{value:'api',label:'API gateway'},{value:'worker',label:'Worker'},{value:'worker-old',label:'Worker archived',disabled:true},{value:'db',label:'Database'}],query:'work',expected:'worker'})]},
];
