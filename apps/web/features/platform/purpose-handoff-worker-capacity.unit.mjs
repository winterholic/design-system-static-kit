import test from 'node:test';
import assert from 'node:assert/strict';
import {availableParallelism} from 'node:os';
import * as service from '@winterholic/design-system-static-kit/service';
import {listAllMaterials} from './material-library.mjs';
import {evaluatePurposeStudioHandoff, readCQ} from './purpose-handoff.mjs';

const families = listAllMaterials(service.listPlatformMaterials, 'purpose-family')
  .map(row => service.getPlatformMaterial({id: row.id}).value);
const registry = {
  families,
  visuals: listAllMaterials(service.listPlatformMaterials, 'family').map(row => row.id),
  palettes: listAllMaterials(service.listPlatformMaterials, 'palette').map(row => row.id),
  sets: listAllMaterials(service.listPlatformMaterials, 'subtoken-set').map(row => row.id),
  types: listAllMaterials(service.listPlatformMaterials, 'type-system').map(row => row.id),
};

test('CPU-specific worker capacity saturates at its limit, rejects overflow, and recovers', async () => {
  const {evaluatePurposeHandoffInWorker, workerCapacityFor} = await import('./purpose-handoff-worker-client.mjs');
  assert.deepEqual([1, 2, 3, 4, 8].map(workerCapacityFor), [1, 2, 3, 4, 4], 'worker capacity follows available CPUs with a hard maximum of four');

  const cpuCount = availableParallelism();
  const workerCapacity = workerCapacityFor(cpuCount);
  const pricing = families.find(family => family.id === 'purpose:card.pricing');
  const cq = readCQ({visual: 'bold', device: '390'}, pricing, registry);
  const totalCapacity = workerCapacity + 16;
  const burst = await Promise.allSettled(Array.from({length: totalCapacity + 1}, () =>
    evaluatePurposeHandoffInWorker({family: pricing, cq, registry})));

  assert.equal(burst.filter(result => result.status === 'fulfilled').length, totalCapacity, `${workerCapacity} active plus sixteen queued evaluations fit at ${cpuCount} available CPUs`);
  assert.equal(burst.filter(result => result.status === 'rejected').length, 1, 'one request beyond the finite capacity is rejected');
  const overflow = burst.find(result => result.status === 'rejected');
  assert.match(overflow.reason.message, /대기열이 가득/);

  const recovered = await evaluatePurposeHandoffInWorker({family: pricing, cq, registry});
  const expected = evaluatePurposeStudioHandoff({family: pricing, cq, service, registry});
  assert.equal(recovered.allowed, expected.allowed);
  assert.equal(recovered.handoff.href, expected.handoff.href);
  assert.deepEqual(recovered.handoff.result.value.candidates[0].value.blueprint, expected.handoff.result.value.candidates[0].value.blueprint);
  console.log(`PURPOSE-WORKER-CAPACITY ${JSON.stringify({cpuCount, maxWorkers: workerCapacity, maxQueued: 16, accepted: totalCapacity, recovered: true})}`);
});
