import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {recordCompile} from '../perf/counter.server.ts';

// A purpose detail render can fan out a burst of supported-choice checks; keep it bounded while absorbing that burst.
const MAX_QUEUED = 16;
const MAX_WORKERS = 4;
export function workerCapacityFor(cpuCount) {
  return Math.max(1, Math.min(MAX_WORKERS, Math.floor(cpuCount)));
}
const WORKER_CAPACITY = workerCapacityFor(availableParallelism());
const CORE_TIMEOUT_MS = 30_000;
const workerUrl = new URL('./purpose-handoff-worker.mjs', import.meta.url);

// Internal seam for deterministic pool tests; runtime callers use the default singleton below.
export function createPurposeHandoffWorkerPool({
  workerCapacity = WORKER_CAPACITY,
  makeWorker = () => new Worker(workerUrl, {type: 'module'}),
} = {}) {
  /** @type {{input: object, resolve: (value: any) => void, reject: (error: Error) => void}[]} */
  const queue = [];
  /** @type {Set<Worker>} */
  const workers = new Set();
  /** @type {Map<Worker, {resolve: (value: any) => void, reject: (error: Error) => void, watchdog: ReturnType<typeof setTimeout>}>} */
  const active = new Map();

  function asError(value) {
    const error = new Error(typeof value?.message === 'string' ? value.message : 'Studio 판정 worker가 실패했습니다.');
    if (typeof value?.name === 'string') error.name = value.name;
    if (typeof value?.code === 'string' || typeof value?.code === 'number') error.code = value.code;
    if (typeof value?.stack === 'string') error.stack = value.stack;
    return error;
  }

  function failWorker(instance, error) {
    if (!workers.delete(instance)) return;
    const job = active.get(instance);
    if (job) {
      clearTimeout(job.watchdog);
      active.delete(instance);
      job.reject(error);
    }
    void instance.terminate();
    dispatch();
  }

  function startJob(instance, job) {
    instance.ref();
    const watchdog = setTimeout(() => {
      failWorker(instance, new Error(`Studio 판정 worker가 ${CORE_TIMEOUT_MS}ms 안에 응답하지 않았습니다.`));
    }, CORE_TIMEOUT_MS);
    watchdog.unref();
    active.set(instance, {...job, watchdog});
    try {
      instance.postMessage(job.input);
    } catch (error) {
      clearTimeout(watchdog);
      active.delete(instance);
      job.reject(asError(error));
      dispatch();
    }
  }

  function createWorker() {
    let instance;
    try {
      instance = makeWorker();
    } catch (error) {
      const failed = queue.splice(0);
      for (const job of failed) job.reject(asError(error));
      return null;
    }

    workers.add(instance);
    instance.on('message', message => {
      const job = active.get(instance);
      if (!job) return;
      clearTimeout(job.watchdog);
      active.delete(instance);
      for (let i = 0; i < (message?.calls?.assembleComponents ?? 0); i++) recordCompile('assembleComponents');
      for (let i = 0; i < (message?.calls?.assembleDesign ?? 0); i++) recordCompile('assembleDesign');
      if (message?.ok) job.resolve(message.value);
      else job.reject(asError(message?.error));
      dispatch();
    });
    instance.on('error', error => failWorker(instance, asError(error)));
    instance.on('exit', code => {
      if (workers.has(instance)) failWorker(instance, new Error(`Studio 판정 worker가 예기치 않게 종료됐습니다 (${code}).`));
    });
    return instance;
  }

  function dispatch() {
    while (queue.length > 0 && workers.size < workerCapacity) {
      if (!createWorker()) return;
    }

    for (const instance of workers) {
      if (!queue.length) {
        if (!active.has(instance)) instance.unref();
        continue;
      }
      if (!active.has(instance)) startJob(instance, queue.shift());
    }
  }

  /** @param {{family: object, cq: object, registry: object}} input */
  return function evaluatePurposeHandoffInWorker(input) {
    return new Promise((resolve, reject) => {
      if (queue.length >= MAX_QUEUED) {
        reject(new Error('Studio 판정 대기열이 가득 찼습니다. 다시 선택해 주세요.'));
        return;
      }
      queue.push({input, resolve, reject});
      dispatch();
    });
  };
}

export const evaluatePurposeHandoffInWorker = createPurposeHandoffWorkerPool();
