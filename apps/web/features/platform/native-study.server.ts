import 'server-only';
import {assembleNativeStudy} from '@winterholic/design-system-static-kit/service';
import type {NativeStudyValue} from './NativeStudyEditor';
import type {Envelope} from './types';
// The public Core owns defaults and normalization.
export function nativeStudyFor(preset:string,mode:string,basis?:string):Envelope<NativeStudyValue>{
 const initial=assembleNativeStudy({version:1,preset,mode}) as Envelope<NativeStudyValue>;
 if(!basis||!initial.ok)return initial;
 const content=initial.value.envelope.content;
 if(!content||typeof content!=='object'||Array.isArray(content))return {ok:false,errors:[{code:'BAD_REQUEST',path:'$args.content',message:'등록 기반에 사용할 기본 데이터가 없습니다.'}]};
 return assembleNativeStudy({version:1,preset,mode,content:{...content,basis}}) as Envelope<NativeStudyValue>;
}
