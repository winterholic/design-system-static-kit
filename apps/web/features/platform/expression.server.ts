import 'server-only';
import type {Envelope} from './types';
import {specialistFor} from './workspace-library.server';
type ExpressionValue={standalone:string;envelope:{version:1;kind:string;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
export function expressionForPreset(selection:{preset:string;mode:string}):Envelope<ExpressionValue> {
 return specialistFor('expression',selection) as Envelope<ExpressionValue>;
}
