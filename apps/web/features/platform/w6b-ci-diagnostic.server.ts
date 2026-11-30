/** CI-only event logging used by the W6B pricing handoff overlay. */
export function w6bCiEvent(stage: string, details: Record<string, unknown> = {}) {
  if (process.env.W6B_DIAGNOSTICS !== '1') return;
  const context = (globalThis as typeof globalThis & {__w6bRequestContext?: {getStore(): string | undefined}}).__w6bRequestContext;
  const requestId = context?.getStore();
  process.stderr.write(`[w6b-app] ${JSON.stringify({stage, at: new Date().toISOString(), pid: process.pid, ...(requestId ? {requestId} : {}), ...details})}\n`);
}
