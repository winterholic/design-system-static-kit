import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {availableParallelism} from 'node:os';

test('worker queue accepts exactly its active and waiting capacity, rejects only overflow, drains, and recovers', async () => {
  const {createPurposeHandoffWorkerPool, workerCapacityFor} = await import('./purpose-handoff-worker-client.mjs');
  assert.deepEqual([1, 2, 3, 4, 8].map(workerCapacityFor), [1, 2, 3, 4, 4], 'worker capacity follows available CPUs with a hard maximum of four');

  class ControlledWorker extends EventEmitter {
    posted = [];
    ref() {}
    unref() {}
    postMessage(input) { this.posted.push(input); }
    terminate() { return Promise.resolve(0); }
    completeNext() {
      const input = this.posted.shift();
      assert.ok(input, 'a controlled worker has an active job');
      this.emit('message', {ok: true, value: {id: input.id}, calls: {}});
    }
  }

  const workers = [];
  const evaluate = createPurposeHandoffWorkerPool({
    workerCapacity: 2,
    makeWorker() {
      const worker = new ControlledWorker();
      workers.push(worker);
      return worker;
    },
  });
  const accepted = Array.from({length: 18}, (_, id) => evaluate({id}));
  const overflow = await evaluate({id: 'overflow'}).then(
    value => ({status: 'fulfilled', value}),
    error => ({status: 'rejected', error}),
  );

  assert.equal(workers.length, 2, 'the pool creates no more than its active worker ceiling');
  assert.deepEqual(workers.map(worker => worker.posted.map(input => input.id)), [[0], [1]], 'only two active jobs are posted while sixteen admitted jobs wait in the bounded queue');
  assert.equal(overflow.status, 'rejected');
  assert.match(overflow.error.message, /대기열이 가득/, 'only request 19 beyond two active plus sixteen queued is rejected as overflow');

  for (let id = 0; id < accepted.length; id++) {
    const worker = workers.find(candidate => candidate.posted[0]?.id === id);
    assert.ok(worker, `admitted job ${id} remains active or queued until it is completed`);
    worker.completeNext();
  }
  assert.deepEqual(await Promise.all(accepted), Array.from({length: 18}, (_, id) => ({id})), 'all admitted work drains in order');

  const recovered = evaluate({id: 'recovered'});
  assert.equal(workers.length, 2, 'idle workers are reused after queue overflow');
  assert.deepEqual(workers[0].posted.map(input => input.id), ['recovered']);
  workers[0].completeNext();
  assert.deepEqual(await recovered, {id: 'recovered'});
  console.log('PURPOSE-WORKER-CAPACITY {"active":2,"queued":16,"accepted":18,"overflow":"queue-full","drained":true,"reused":true}');
});
