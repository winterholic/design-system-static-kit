import 'server-only';
import type {Envelope} from './types';
import {specialistFor} from './workspace-library.server';
type CivicLearningValue={standalone:string;envelope:{version:1;kind:string;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
export function civicLearningForPreset(selection:{preset:string;mode:string}):Envelope<CivicLearningValue> {
 return specialistFor('civic-learning',selection) as Envelope<CivicLearningValue>;
}
