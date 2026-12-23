import 'server-only';
import type {Envelope} from './types';
import {specialistFor} from './workspace-library.server';
type TopologyValue={standalone:string;envelope:{version:1;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
export function topologyForPreset(selection:{preset:string;mode:string}):Envelope<TopologyValue> {
 return specialistFor('topology',selection) as Envelope<TopologyValue>;
}
