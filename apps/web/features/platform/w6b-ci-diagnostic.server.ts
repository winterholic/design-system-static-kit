import {appendFileSync} from 'node:fs';

/** CI-only event logging used by the W6B pricing handoff overlay. */
export function w6bCiEvent(stage: string, details: Record<string, unknown> = {}) {
  if (process.env.W6B_DIAGNOSTICS !== '1') return;
  const context = (globalThis as typeof globalThis & {__w6bRequestContext?: {getStore(): string | undefined}}).__w6bRequestContext;
  const requestId = context?.getStore();
  const event = {stage, at: new Date().toISOString(), pid: process.pid, ...(requestId ? {requestId} : {}), ...details};
  const json = JSON.stringify(event);
  process.stderr.write(`[w6b-app] ${json}\n`);
  if (process.env.W6B_DIAGNOSTICS_PATH) appendFileSync(process.env.W6B_DIAGNOSTICS_PATH, `${json}\n`);
}
