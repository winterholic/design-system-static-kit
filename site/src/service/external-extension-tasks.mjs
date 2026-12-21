// Internal audit fixtures only. No public request keys or arbitrary task content.
const landing=(id,title,body,features)=>({id,title,content:{title,hero:{title,body},features:features.map(([title,body])=>({title,body}))}});
const dashboard=(id,title,metrics)=>({id,title,content:{title,kpis:metrics.map(([label,value])=>({label,value}))}});
const t=(id,title,data)=>({id,title,...data});
const list=(id,title,labels)=>t(id,title,{labels});
const logs=(id,title,messages)=>t(id,title,{messages});
const diff=(id,title,before,after)=>t(id,title,{before,after});
export const EXTENSION_TASKS=Object.freeze({
 'striped-pattern':[dashboard('warehouse','Warehouse inspection',[['Available','72'],['Reserved','28']]),dashboard('coverage','Coverage review',[['Verified','91'],['Pending','9']])],
 'retro-grid':[dashboard('network','Network capacity',[['Active','18'],['Standby','4']]),dashboard('compute','Compute allocation',[['Allocated','64'],['Free','36']])],
 'light-rays':[landing('launch','Product launch','Explore the new workspace.',[['Explore','Discover the features.'],['Compare','Review the available plans.']]),landing('portfolio','Design portfolio','Review selected work.',[['Projects','Inspect recent designs.'],['Process','Review the creative process.']])],
 'progressive-blur':[dashboard('documents','Document review',[['Reviewed','24'],['Open','6']]),dashboard('service','Service overview',[['Healthy','12'],['Warning','2']])],
 'border-beam':[landing('onboarding','Workspace onboarding','Review the available setup steps.',[['Setup','Configure your workspace.'],['Review','Confirm the settings.']]),landing('pricing','Plan comparison','Compare the included features.',[['Starter','For a small team.'],['Team','For shared work.']])],
 'glare-hover':[landing('catalog','Product catalog','Explore the available selections.',[['Essentials','Review core features.'],['Extras','Review additional options.']]),landing('showcase','Project showcase','Explore selected project summaries.',[['Research','Inspect the background.'],['Results','Review the findings.']])],
 'gesture':[t('drawer','Drawer resistance',{label:'Drawer displacement (px)',initial:80}),t('panel','Panel resistance',{label:'Panel displacement (px)',initial:180})],
 'ripple':[t('sync','Sync confirmation',{value:'12 / 12',caption:'Synchronized records'}),t('save','Save confirmation',{value:'3 / 3',caption:'Saved changes'})],
 'blur-fade':[t('results','Result reveal',{value:'24',caption:'Matched results'}),t('summary','Summary reveal',{value:'8',caption:'Reviewed findings'})],
 'scroll-progress':[t('policy','Policy reading',{labels:['Scope','Retention','Access','Contact']}),t('manual','Setup manual',{labels:['Requirements','Installation','Configuration','Verification','Troubleshooting']})],
 'number-ticker':[t('inventory','Inventory count',{count:64}),t('checks','Verified checks',{count:240})],
 'code-comparison':[diff('retry','Retry configuration','retries = 1\ntimeout = 500\nenabled = true','retries = 3\ntimeout = 900\nenabled = true'),diff('pool','Connection pool','minimum = 2\nmaximum = 12\nlogging = true','minimum = 4\nmaximum = 24\nlogging = true')],
 'terminal':[logs('build','Build inspection',['Build queued','Dependencies checked','Build passed']),logs('backup','Backup inspection',['Backup queued','Archive verified','Backup passed'])],
 'dock':[list('developer','Developer navigation',['Overview','Source','Checks','Settings']),list('designer','Design navigation',['Overview','Assets','Review','Settings'])],
 'animated-list':[list('release','Release activity',['Prepare release','Review changes','Verify output','Publish preview']),list('inspection','Inspection activity',['Collect evidence','Check records','Review exceptions','Archive notes'])],
 'range-selection':[list('inventory','Inventory selection',['Inspect stock','Check count','Unavailable bin','Approve count']),list('documents','Document selection',['Open draft','Inspect changes','Locked record','Approve draft'])],
 'grid-navigation':[list('jobs','Job inspection',['Compile','Verify','Package']),list('services','Service inspection',['Gateway','Worker','Storage'])],
 'reorder-list':[list('publish','Publishing order',['Draft','Edit','Approve','Publish']),list('triage','Triage order',['Collect','Classify','Assign','Resolve'])]
});
export function extensionTask(preset,id){
 const tasks=Object.hasOwn(EXTENSION_TASKS,preset)?EXTENSION_TASKS[preset]:null;
 const task=tasks?.find(t=>t.id===id);
 if(!task)throw Error('Unknown closed extension task');
 return structuredClone(task);
}
