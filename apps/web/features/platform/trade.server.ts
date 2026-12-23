import 'server-only';
import type {Envelope} from './types';
import {specialistFor} from './workspace-library.server';
type TradeValue={standalone:string;envelope:{version:1;kind:string;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
export function tradeForPreset(selection:{preset:string;mode:string}):Envelope<TradeValue> {
 return specialistFor('trade',selection) as Envelope<TradeValue>;
}
