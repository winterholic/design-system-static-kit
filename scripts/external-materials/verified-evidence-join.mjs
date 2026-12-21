// Historical merged evidence joined to current closed fixture IDs. Never grants production approval.
const need=(ok,message)=>{if(!ok)throw Error('VERIFIED_EVIDENCE: '+message);};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const ids=['native-board','native-performance','reuse-first','new-review','extension-performance','candidate-overlap','rights-export','external-extension-tasks'];
const sorted=x=>[...x].sort();
export function joinVerifiedEvidence({routing,verified,extensionObservation,reuse,newReview,overlap,boards,externalExtensions}){
 need(verified?.version===1&&verified.scope==='merged-candidate-evidence-only'&&verified.productionPromotion===false,'invalid verified scope');
 const records=new Map();
 for(const r of verified.observations??[]){
  need(ids.includes(r.id)&&!records.has(r.id)&&hex(r.head)&&hex(r.merge)&&r.head!==r.merge&&positive(r.pr)&&positive(r.verify),'invalid exact-head record '+r.id);
  records.set(r.id,r);
 }
 need(records.size===ids.length&&new Set([...records.values()].map(r=>r.pr)).size===ids.length,'missing/duplicate exact-head record');
 const routes=new Map(routing.rows.map(r=>[r.key,r]));
 need(routes.size===routing.rows.length&&routing.productionPromotion===false,'invalid routes');
 const materialRows=routing.rows.filter(r=>r.route!=='composition-only'),byKey=new Map(materialRows.map(r=>[r.key,{key:r.key,taskEvidence:[],performanceEvidence:[],productionPromotion:false}]));
 const reference=id=>{const r=records.get(id);return {pr:r.pr,head:r.head,merge:r.merge,verify:r.verify,...(r.performance?{performance:r.performance}:{}),...(r.web?{web:r.web}:{})};};
 const addTasks=(key,kind,tasks,id)=>{
  const row=byKey.get(key);need(row&&Array.isArray(tasks)&&tasks.length>=2&&tasks.every(t=>typeof t==='string'&&t.length)&&new Set(tasks).size===tasks.length,'invalid task evidence '+key);
  need(!row.taskEvidence.some(t=>t.kind===kind),'duplicate task evidence '+key);
  row.taskEvidence.push({kind,taskIds:sorted(tasks),reference:reference(id),scope:'synthetic-candidate-only'});
 };
 for(const [kind,rows] of [['reuse-first',reuse],['new-review',newReview]]){
  const expected=sorted(materialRows.filter(r=>r.route===kind).map(r=>r.key));
  need(JSON.stringify(sorted(rows.map(r=>r.key)))===JSON.stringify(expected),'route coverage '+kind);
  for(const r of rows)addTasks(r.key,kind,r.taskIds,kind);
 }
 const externalExpected=sorted(materialRows.filter(r=>r.route==='extend'&&r.key.startsWith('external:')).map(r=>r.key));
 const taskRef=records.get('external-extension-tasks');
 need(positive(taskRef.web)&&positive(taskRef.performance),'missing extension task CI reference');
 need(Array.isArray(externalExtensions)&&JSON.stringify(sorted(externalExtensions.map(r=>r.key)))===JSON.stringify(externalExpected),'external extension task coverage');
 for(const r of externalExtensions){need(r.taskIds.length===2,'expected two extension tasks '+r.key);addTasks(r.key,'external-extension-tasks',r.taskIds,'external-extension-tasks');}
 const overlapKeys=materialRows.filter(r=>r.route==='candidate-overlap').map(r=>r.key);
 need(overlapKeys.length===2&&overlapKeys.includes('native:text-morph')&&overlapKeys.includes('external:word-rotate'),'overlap coverage');
 for(const key of overlapKeys)addTasks(key,'overlap-comparison',overlap,'candidate-overlap');
 const native=materialRows.filter(r=>r.key.startsWith('native:'));
 need(new Set(boards.map(b=>b.id)).size===boards.length,'duplicate board');
 for(const b of boards)need(b.items.every(i=>byKey.has('native:'+i.preset))&&new Set(b.items.map(i=>i.preset)).size===b.items.length,'invalid board placement');
 for(const r of native){
  addTasks(r.key,'native-board',boards.filter(b=>b.items.some(i=>'native:'+i.preset===r.key)).map(b=>b.id),'native-board');
  need(positive(records.get('native-performance').performance),'native performance run missing');
  byKey.get(r.key).performanceEvidence.push({kind:'native-standalone',reference:reference('native-performance'),scope:'workflow-completed; detailed measurements not ingested'});
 }
 const ext=extensionObservation,ref=records.get('extension-performance');
 need(ext?.scope==='extension-paired-default-state-observation'&&ext.productionPromotion===false&&ext.review==='pending'&&ext.sourceSha===ref.head&&ext.mergeSha===ref.merge&&ext.verifyRun===ref.verify&&ext.performanceRun===ref.performance&&positive(ref.performance),'extension provenance mismatch');
 const seen=new Set(),artifacts=new Set();
 for(const group of ext.groups){
  need(positive(group.artifact)&&!artifacts.has(group.artifact),'invalid artifact');artifacts.add(group.artifact);
  for(const r of group.rows){
   need(routes.get(r.key)?.route==='extend'&&!seen.has(r.key)&&r.complete===true&&r.expected===48&&r.measured===48&&Number.isSafeInteger(r.findings)&&r.findings>=0,'invalid extension measurement '+r.key);seen.add(r.key);
   byKey.get(r.key).performanceEvidence.push({kind:'registered-extension-paired',reference:reference('extension-performance'),artifact:group.artifact,measured:r.measured,findings:r.findings,scope:'default-state observation; not a performance budget pass'});
  }
 }
 need(JSON.stringify(sorted(seen))===JSON.stringify(sorted(materialRows.filter(r=>r.route==='extend').map(r=>r.key))),'extension route coverage');
 for(const r of byKey.values()){
  r.taskEvidence.sort((a,b)=>a.kind.localeCompare(b.kind));r.performanceEvidence.sort((a,b)=>a.kind.localeCompare(b.kind));
  if(r.key.startsWith('external:'))r.rightsAuditReference=reference('rights-export');
 }
 const rows=[...byKey.values()].sort((a,b)=>a.key.localeCompare(b.key));
 return {scope:'merged-candidate-evidence-only',rows,summary:{materials:rows.length,verifiedTaskMaterials:rows.filter(r=>r.taskEvidence.length).length,registeredExtensionMeasured:seen.size,registeredExtensionSamples:rows.flatMap(r=>r.performanceEvidence).reduce((n,r)=>n+(r.measured??0),0),nativeStandaloneWorkflowMaterials:native.length,rightsAuditMaterials:rows.filter(r=>r.rightsAuditReference).length,productionPromoted:0}};
}
