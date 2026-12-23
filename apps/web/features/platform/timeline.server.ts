import 'server-only';
import type {Envelope} from './types';
import {specialistFor} from './workspace-library.server';
type TimelineValue={standalone:string;envelope:{version:1;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
export function timelineForPreset(selection:{preset:string;mode:string}):Envelope<TimelineValue> {
 return specialistFor('timeline',selection) as Envelope<TimelineValue>;
}
