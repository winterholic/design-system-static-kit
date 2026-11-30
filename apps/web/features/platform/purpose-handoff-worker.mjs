import {parentPort} from 'node:worker_threads';
import {appendFileSync} from 'node:fs';
import * as core from '@winterholic/design-system-static-kit/service';
import {evaluatePurposeStudioHandoff} from './purpose-handoff.mjs';

if (!parentPort) throw new Error('purpose-handoff-worker requires a worker thread');

const service = {
  assembleComponents(request) {
    callCounts.assembleComponents++;
    return core.assembleComponents(request);
  },
  assembleDesign(request) {
    callCounts.assembleDesign++;
    return core.assembleDesign(request, {
      include: ['html', 'css', 'tokens', 'manifest', 'blueprint', 'script', 'standalone'],
    });
  },
};
const callCounts = {assembleComponents: 0, assembleDesign: 0};
function w6bCiWorkerEvent(stage, details) {
  const event = {stage, at: new Date().toISOString(), pid: process.pid, ...details};
  const line = `[w6b-app] ${JSON.stringify(event)}\n`;
  process.stderr.write(line);
  if (process.env.W6B_DIAGNOSTICS_PATH) appendFileSync(process.env.W6B_DIAGNOSTICS_PATH, line);
}

parentPort.on('message', input => {
  try {
    callCounts.assembleComponents = 0;
    callCounts.assembleDesign = 0;
    const diagnosticRequestId = input?.diagnosticRequestId;
    const diagnostic = process.env.W6B_DIAGNOSTICS === '1' && typeof diagnosticRequestId === 'string';
    const startedAt = process.hrtime.bigint();
    if (diagnostic) w6bCiWorkerEvent('availability-core-start', {requestId: diagnosticRequestId, family: input.family?.id, selection: input.cq});
    const value = evaluatePurposeStudioHandoff({...input, service});
    if (diagnostic) w6bCiWorkerEvent('availability-core-end', {requestId: diagnosticRequestId, family: input.family?.id, durationMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1e4) / 100, allowed: value.allowed, handoffReason: value.handoffReason});
    parentPort.postMessage({
      ok: true,
      value,
      calls: callCounts,
    });
  } catch (error) {
    if (process.env.W6B_DIAGNOSTICS === '1' && typeof input?.diagnosticRequestId === 'string') {
      w6bCiWorkerEvent('availability-core-error', {requestId: input.diagnosticRequestId, family: input.family?.id, errorName: error?.name});
    }
    parentPort.postMessage({
      ok: false,
      calls: callCounts,
      error: {
        name: error?.name,
        message: error?.message,
        stack: error?.stack,
        code: error?.code,
      },
    });
  }
});
