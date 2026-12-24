import {assembleFoundationSpecimen, FOUNDATION_SPECIMEN_SCHEMA, ICON_MATERIALS, SPACING_MATERIALS} from '@winterholic/design-system-static-kit/service';

export const FOUNDATION_DEVICES = Object.freeze([320,390,768,1280]);
/** @returns {{id:string,kind:string,label:string}[]} */
export const foundationChoices = () => [...SPACING_MATERIALS, ...ICON_MATERIALS].map(({id,kind,label})=>({id,kind,label}));

/** @param {URLSearchParams} params */
export function foundationStudioSelection(params) {
  const keys=['material','mode','device'];
  if ([...params.keys()].some(key=>!keys.includes(key))||keys.some(key=>params.getAll(key).length>1)) return null;
  const material=params.get('material')??'spacing:comfortable',mode=params.get('mode')??'light',device=params.get('device')??'390';
  if (!foundationChoices().some(c=>c.id===material)||!['light','dark'].includes(mode)||!FOUNDATION_DEVICES.map(String).includes(device)) return null;
  return {material,mode,device:Number(device)};
}

/** @param {{material:string,mode?:string,device?:number}} selection */
export function foundationStudioHref({material,mode='light',device=390}){
  return '/studio/foundations?'+new URLSearchParams({material,mode,device:String(device)});
}

/** @param {{material:string,mode:string,device:number}} selection @returns {{ok:true,value:{files:Record<string,string>}}|{ok:false,errors?:unknown[]}} */
export function foundationStudioResult(selection) {
  return assembleFoundationSpecimen({schema:FOUNDATION_SPECIMEN_SCHEMA,material:selection.material,mode:selection.mode});
}
