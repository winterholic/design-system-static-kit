import 'server-only';
import type {Envelope} from './types';
import {specialistFor} from './workspace-library.server';
type SpatialValue={standalone:string;envelope:{version:1;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
export function spatialForPreset(selection:{preset:string;mode:string}):Envelope<SpatialValue> {
 return specialistFor('spatial',selection) as Envelope<SpatialValue>;
}
