import {REGISTERED_SURFACE_EXTENSIONS} from '../../src/service/external-registered-surface.mjs';
import {REGISTERED_STATE_EXTENSIONS} from '../../src/service/external-registered-state.mjs';
import {REGISTERED_WORKSPACE_EXTENSIONS} from '../../src/service/external-registered-workspace.mjs';
import {assembleExternalStudy} from '../../src/service/external-study.mjs';
import {assembleNativeStudy} from '../../src/service/native-study.mjs';
import {performanceCases,repeatedSchedule,aggregateRepeated,summarizePerformance} from './external-performance-plan.mjs';
const groups=Object.freeze({'external-surface':REGISTERED_SURFACE_EXTENSIONS,'external-state':REGISTERED_STATE_EXTENSIONS,'external-workspace':REGISTERED_WORKSPACE_EXTENSIONS,'native-control':Object.freeze(['cascade-select','inline-edit','angle-slider']),'native-motion':Object.freeze(['transition-panel','tilt-card'])});
export const EXTENSION_GROUPS=Object.freeze(Object.keys(groups));
export function extensionTargets(group){
 if(!Object.hasOwn(groups,group))throw Error('Unknown extension group');
 return groups[group].map(preset=>({group,preset,key:(group.startsWith('native-')?'native:':'external:')+preset}));
}
export function extensionRequests(target,mode){
 if(!['light','dark'].includes(mode)||!extensionTargets(target.group).some(t=>t.key===target.key&&t.preset===target.preset))throw Error('Invalid extension target');
 const original={version:1,preset:target.preset,mode};
 return {original,registered:{...original,content:{basis:'registered'}}};
}
export function renderExtensionPair(target,mode){
 const q=extensionRequests(target,mode),assemble=target.group.startsWith('native-')?assembleNativeStudy:assembleExternalStudy;
 const render=request=>{const r=assemble(request);if(!r.ok)throw Error('Core refused '+target.key+': '+JSON.stringify(r.errors));const v=r.value,replay=assemble(v.envelope);if(!replay.ok||v.standalone!==replay.value.standalone)throw Error('Envelope replay differs: '+target.key);return v;};
 const original=render(q.original);
 // Native registered basis requires the actual normalized data, not an empty object after removing basis.
 const registeredRequest=target.group.startsWith('native-')?{...q.registered,content:{...original.envelope.content,basis:'registered'}}:q.registered;
 const registered=render(registeredRequest);
 const meta=target.group.startsWith('native-')?(registered.nativeControlStudy??registered.nativeMotionStudy):registered.externalStudy;
 if(!meta?.registeredBasis||meta.productionPromotion!==false||original.standalone===registered.standalone)throw Error('Not an isolated registered extension: '+target.key);
 return {original,registered,basis:meta.registeredBasis};
}
export function extensionPlan(target){return performanceCases([target.preset]);}
export function extensionSchedule(target){return repeatedSchedule(extensionPlan(target),3);}
export function summarizeExtension(target,samples){
 const cases=extensionPlan(target),repeated=aggregateRepeated(cases,samples,3),summary=summarizePerformance(cases,repeated.rows);
 return {...summary,complete:summary.complete&&repeated.complete,repeatCoverage:{complete:repeated.complete,errors:repeated.errors,expectedSamples:repeated.expectedSamples,measuredSamples:repeated.measuredSamples},medianPairedDeltas:repeated.paired};
}
