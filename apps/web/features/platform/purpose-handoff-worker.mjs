import {parentPort} from 'node:worker_threads';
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

parentPort.on('message', input => {
  try {
    callCounts.assembleComponents = 0;
    callCounts.assembleDesign = 0;
    parentPort.postMessage({
      ok: true,
      value: evaluatePurposeStudioHandoff({...input, service}),
      calls: callCounts,
    });
  } catch (error) {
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
