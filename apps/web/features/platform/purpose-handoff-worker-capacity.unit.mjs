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

test('CPU-specific worker capacity stays bounded, rejects overflow, and recovers', async () => {
  const {evaluatePurposeHandoffInWorker, workerCapacityFor} = await import('./purpose-handoff-worker-client.mjs');
  assert.deepEqual([1, 2, 3, 4, 8].map(workerCapacityFor), [1, 2, 3, 4, 4], 'worker capacity follows available CPUs with a hard maximum of four');

  const cpuCount = availableParallelism();
  const workerCapacity = workerCapacityFor(cpuCount);
  const pricing = families.find(family => family.id === 'purpose:card.pricing');
  const cq = readCQ({visual: 'bold', device: '390'}, pricing, registry);
  const totalCapacity = workerCapacity + 16;
  const burst = await Promise.allSettled(Array.from({length: totalCapacity + 1}, () =>
    evaluatePurposeHandoffInWorker({family: pricing, cq, registry})));

  const fulfilled = burst.filter(result => result.status === 'fulfilled').length;
  const rejected = burst.filter(result => result.status === 'rejected');
  const activeCapacity = fulfilled - 16;
  assert.ok(activeCapacity >= 1, 'at least one worker runs while the 16-entry queue saturates');
  assert.ok(activeCapacity <= workerCapacity, `${activeCapacity} effective workers do not exceed the ${workerCapacity}-worker CPU ceiling (${cpuCount} CPUs)`);
  assert.ok(fulfilled <= totalCapacity, 'active worker capacity plus sixteen queued evaluations is a hard upper bound');
  assert.ok(rejected.length >= 1, 'requests beyond the finite capacity are rejected');
  assert.ok(rejected.every(result => /대기열이 가득/.test(result.reason.message)), 'every overflow rejection comes from the bounded queue');

  const recovered = await evaluatePurposeHandoffInWorker({family: pricing, cq, registry});
  const expected = evaluatePurposeStudioHandoff({family: pricing, cq, service, registry});
  assert.equal(recovered.allowed, expected.allowed);
  assert.equal(recovered.handoff.href, expected.handoff.href);
  assert.deepEqual(recovered.handoff.result.value.candidates[0].value.blueprint, expected.handoff.result.value.candidates[0].value.blueprint);
  console.log(`PURPOSE-WORKER-CAPACITY ${JSON.stringify({cpuCount, maxWorkers: workerCapacity, activeCapacity, maxQueued: 16, accepted: fulfilled, recovered: true})}`);
});
