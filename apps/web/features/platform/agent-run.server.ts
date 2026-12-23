import 'server-only';
import type {Envelope} from './types';
import {specialistFor} from './workspace-library.server';
type AgentValue={standalone:string;envelope:{version:1;mode:'light'|'dark';input:unknown};baseBlueprint:Record<string,unknown>};
export function agentRunForPreset(selection:{preset:string;mode:string}):Envelope<AgentValue> {
 return specialistFor('agent-runs',selection) as Envelope<AgentValue>;
}
