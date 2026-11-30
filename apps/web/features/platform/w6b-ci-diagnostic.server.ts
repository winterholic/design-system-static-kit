import {appendFileSync} from 'node:fs';

/** CI-only event log for the isolated W6B verification overlay. */
export function w6bCiEvent(stage: string, details: Record<string, unknown> = {}) {
  if (process.env.W6B_DIAGNOSTICS !== '1') return;
  const context = (globalThis as typeof globalThis & {__w6bRequestContext?: {getStore(): string | undefined}}).__w6bRequestContext;
  const requestId = context?.getStore();
  const event = {stage, at: new Date().toISOString(), pid: process.pid, ...(requestId ? {requestId} : {}), ...details};
  const line = `${JSON.stringify(event)}\n`;
  process.stderr.write(`[w6b-app] ${line}`);
  if (process.env.W6B_DIAGNOSTICS_PATH) appendFileSync(process.env.W6B_DIAGNOSTICS_PATH, line);
}
