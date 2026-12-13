// Independent studies are not promoted materials. Keep third-party rights registry separate.
import {assembleNativeControlStudy,NATIVE_CONTROL_STUDIES} from './native-control-study.mjs';
import {assembleNativeMotionStudy,NATIVE_MOTION_STUDIES} from './native-motion-study.mjs';
import {assembleNativeCreativeStudy,NATIVE_CREATIVE_STUDIES} from './native-creative-study.mjs';
import {guard,ok,fail,isPlain,badRequest,checkKeys} from './envelope.mjs';
export const NATIVE_STUDY_CATALOG=Object.freeze([["cascade-select","control","종속 선택"],["inline-edit","control","인라인 편집"],["angle-slider","control","각도 조절"],["text-morph","motion","텍스트 전환"],["text-scramble","motion","문자 복원"],["transition-panel","motion","패널 전환"],["tilt-card","motion","입체 카드"],["image-crop","creative","이미지 크롭"],["signature-pad","creative","샘플 드로잉"],["creative-review","composition","이미지 검토 조합"]].map(([id,group,label])=>Object.freeze({id,group,label,status:'isolated-candidate'})));
export const NATIVE_STUDY_PRESETS=Object.freeze(NATIVE_STUDY_CATALOG.map(x=>x.id));
const runners=new Map([...NATIVE_CONTROL_STUDIES.map(id=>[id,assembleNativeControlStudy]),...NATIVE_MOTION_STUDIES.map(id=>[id,assembleNativeMotionStudy]),...NATIVE_CREATIVE_STUDIES.map(id=>[id,assembleNativeCreativeStudy])]);
export function assembleNativeStudy(request){
 return guard(()=>{
  if(!isPlain(request))return fail([badRequest('$args','Expected native study request')]);
  const bad=checkKeys(request,['version','preset','mode','content'],'$args');if(bad)return fail([bad]);
  if(request.version!==1||!NATIVE_STUDY_PRESETS.includes(request.preset)||!['light','dark'].includes(request.mode))return fail([badRequest('$args','Expected version 1, known native study and light/dark mode')]);
  const meta=NATIVE_STUDY_CATALOG.find(x=>x.id===request.preset),runner=runners.get(request.preset);
  const result=runner(request);if(!result.ok)return result;
  return ok({...result.value,nativeStudy:{...meta,implementation:'independent-browser-standard',productionPromotion:false}},result.warnings);
 });
}
