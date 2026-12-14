// Closed synthetic tasks for new-review candidates. No new registry IDs.
const t=(id,title,body,content)=>({id,title,body,...(content?{content}:{})});
const rows=[
 ['external','aurora-text','landing',[t('product-launch','Workspace launch','Introduce the new workspace.'),t('design-portfolio','Design portfolio','Introduce the selected design projects.')]],
 ['external','line-shadow-text','landing',[t('campaign-title','Campaign overview','Introduce the campaign scope.'),t('event-title','Event preview','Present the event program.')]],
 ['external','orbiting-circles','landing',[t('integration-overview','Connected services','Review available integration options.'),t('team-network','Connected teams','Review cross-team collaboration.')]],
 ['external','typing-animation','landing',[t('onboarding','Ready to begin','Introduce the onboarding steps.'),t('release-preview','Release ready','Introduce the release highlights.')]],
 ['external','liquid-shape','landing',[t('brand-preview','Brand exploration','Compare visual silhouette options.'),t('creative-concept','Concept review','Review a synthetic concept before approval.')]],
 ['external','lens','dashboard',[t('diagram-inspection','Diagram inspection','Inspect details of a synthetic chart.',{label:'Synthetic service topology'}),t('design-detail','Design detail review','Inspect details of a synthetic layout.',{label:'Synthetic layout diagram'})]],
 ['external','hexagon-pattern','landing',[t('network-product','Network overview','Introduce a structured network product.'),t('research-project','Research overview','Introduce a geometric research theme.')]],
 ['external','meteors','landing',[t('launch-story','Launch overview','Introduce the product release.'),t('space-portfolio','Space portfolio','Present selected creative work.')]],
 ['external','glyph-matrix','dashboard',[t('agent-status','Agent review','Inspect a synthetic agent state.',{label:'Review agent',state:'working',seed:37}),t('build-status','Build review','Inspect a completed synthetic build.',{label:'Build status',state:'complete',seed:101})]],
 ['external','animated-beam','dashboard',[t('pipeline','Pipeline review','Review a synthetic three-stage workflow.',{labels:['Collect','Validate','Export'],state:'working'}),t('approval','Approval review','Review a synthetic approval flow.',{labels:['Request','Review','Decision'],state:'complete'})]],
 ['external','icon-cloud','dashboard',[t('tools','Tool inventory','Explore a synthetic inventory.',{items:['Code','Logs','Build','Review']}),t('assets','Asset inventory','Explore a synthetic design inventory.',{items:['Icons','Fonts','Colors','Layouts','Images']})]],
 ['native','text-scramble','dashboard',[t('trace','Trace review','Review a synthetic trace transition.',{labels:['Idle','Trace received']}),t('publish','Publishing review','Review local publishing status.',{labels:['Draft','Preview ready']})]],
 ['native','image-crop','dashboard',[t('thumbnail','Thumbnail review','Inspect a synthetic image crop.',{crop:{x:40,y:24,width:240,height:144}}),t('detail','Detail crop review','Inspect a different synthetic crop.',{crop:{x:80,y:40,width:160,height:100}})]],
 ['native','signature-pad','dashboard',[t('sketch','Sketch review','Draw a local synthetic sample, not a signature.' ,{strokes:[]}),t('annotation','Annotation review','Inspect a local sample drawing, not identity verification.',{strokes:[]})]],
];
export const NEW_REVIEW_TASKS=Object.freeze(rows.map(([source,preset,kind,tasks])=>({key:source+':'+preset,source,preset,kind,tasks})));
export function pageRequest(row,task,mode){
 if(row.kind==='landing')return {purpose:'saas-landing',pattern:'marketing-landing',mode,styleContext:'style-context:trust',candidates:1,content:{title:task.title,hero:{title:task.title,body:task.body},features:[{title:'Overview',body:'Review the scope.'},{title:'Next steps',body:'Choose a suitable option.'}]}};
 return {purpose:'work-dashboard',pattern:'dashboard-grid',mode,candidates:1,content:{title:task.title,kpis:[{label:'Ready',value:'82'},{label:'Pending',value:'18'}]}};
}
