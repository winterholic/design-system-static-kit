// Closed catalog of independently implemented, isolated studies. Not production registry entries.
import {NATIVE_CONTROL_STUDIES,assembleNativeControlStudy} from './native-control-study.mjs';
import {NATIVE_MOTION_STUDIES,assembleNativeMotionStudy} from './native-motion-study.mjs';
import {NATIVE_CREATIVE_STUDIES,assembleNativeCreativeStudy} from './native-creative-study.mjs';
import {guard,ok,fail,isPlain,checkKeys,badRequest} from './envelope.mjs';
import {NATIVE_BOARD_PRESET,assembleNativeStudyBoard} from './native-study-board.mjs';

const groups=[
 ['control',NATIVE_CONTROL_STUDIES,assembleNativeControlStudy],
 ['motion',NATIVE_MOTION_STUDIES,assembleNativeMotionStudy],
 ['creative',NATIVE_CREATIVE_STUDIES,assembleNativeCreativeStudy],
 ['composition',[NATIVE_BOARD_PRESET],assembleNativeStudyBoard],
];
const labels={'cascade-select':'종속 선택','inline-edit':'인라인 편집','angle-slider':'각도 조절','text-morph':'텍스트 전환','text-scramble':'문자 복원','transition-panel':'전환 패널','tilt-card':'입체 카드','image-crop':'이미지 크롭','signature-pad':'샘플 드로잉','creative-review':'이미지 검토 조합','native-board':'복합 재료 보드'};
export const NATIVE_STUDY_PRESETS=Object.freeze(groups.flatMap(([,ids])=>ids));
export const NATIVE_STUDY_CATALOG=Object.freeze(groups.flatMap(([group,ids])=>ids.map(id=>Object.freeze({id,group,label:labels[id],kind:id==='creative-review'||id===NATIVE_BOARD_PRESET?'composition':'material',status:'isolated-candidate'}))));
export function listNativeStudies(request={}){
 return guard(()=>{
  if(!isPlain(request))return fail([badRequest('$args','Expected native study query')]);
  const bad=checkKeys(request,['q','group'],'$args');if(bad)return fail([bad]);
  if(request.q!==undefined&&(typeof request.q!=='string'||request.q.length>80))return fail([badRequest('$args.q','Expected text up to 80 characters')]);
  if(request.group!==undefined&&!['control','motion','creative','composition'].includes(request.group))return fail([badRequest('$args.group','Unknown group')]);
  const q=(request.q??'').trim().toLowerCase(),items=NATIVE_STUDY_CATALOG.filter(x=>(!request.group||x.group===request.group)&&(!q||(x.id+' '+x.label).toLowerCase().includes(q)));
  return ok({items,total:items.length,groups:['control','motion','creative','composition']});
 });
}
export function assembleNativeStudy(request){
 return guard(()=>{
  if(!isPlain(request))return fail([badRequest('$args','Expected native study request')]);
  const bad=checkKeys(request,['version','preset','mode','content'],'$args');if(bad)return fail([bad]);
  const group=groups.find(([,ids])=>ids.includes(request.preset));
  if(request.version!==1||!group||!['light','dark'].includes(request.mode))return fail([badRequest('$args','Expected version 1, known preset and light/dark mode')]);
  const r=group[2](request);if(!r.ok)return r;
  const record=NATIVE_STUDY_CATALOG.find(x=>x.id===request.preset);
  return ok({...r.value,nativeStudy:{...record,implementation:'independent-browser-standard',composition:request.preset===NATIVE_BOARD_PRESET?r.value.nativeBoard.items:record.kind==='composition'?['purpose:media.image-comparison','image-crop','signature-pad']:null,productionPromotion:false}},r.warnings);
 });
}
