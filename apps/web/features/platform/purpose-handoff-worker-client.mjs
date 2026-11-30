import {Worker} from 'node:worker_threads';
import {recordCompile} from '../perf/counter.server.ts';

// A purpose detail render can fan out a burst of supported-choice checks; keep it bounded while absorbing that burst.
const MAX_QUEUED = 16;
const CORE_TIMEOUT_MS = 30_000;
/** @type {Worker | null} */
let worker = null;
/** @type {{input: object, resolve: (value: any) => void, reject: (error: Error) => void}[]} */
const queue = [];
/** @type {{input: object, resolve: (value: any) => void, reject: (error: Error) => void} | null} */
let active = null;
/** @type {ReturnType<typeof setTimeout> | null} */
let watchdog = null;

function asError(value) {
  const error = new Error(typeof value?.message === 'string' ? value.message : 'Studio 판정 worker가 실패했습니다.');
  if (typeof value?.name === 'string') error.name = value.name;
  if (typeof value?.code === 'string' || typeof value?.code === 'number') error.code = value.code;
  if (typeof value?.stack === 'string') error.stack = value.stack;
  return error;
}

function failWorker(instance, error) {
  if (worker !== instance) return;
  worker = null;
  if (watchdog) clearTimeout(watchdog);
  watchdog = null;
  const failed = [active, ...queue].filter(Boolean);
  active = null;
  queue.length = 0;
  for (const job of failed) job.reject(error);
}

function dispatch() {
  if (active || queue.length === 0) {
    if (!active && worker) worker.unref();
    return;
  }

  if (!worker) {
    try {
      worker = new Worker(new URL('./purpose-handoff-worker.mjs', import.meta.url), {type: 'module'});
    } catch (error) {
      const failed = queue.splice(0);
      for (const job of failed) job.reject(asError(error));
      return;
    }
    const instance = worker;
    instance.on('message', message => {
      if (worker !== instance || !active) return;
      const job = active;
      active = null;
      if (watchdog) clearTimeout(watchdog);
      watchdog = null;
      for (let i = 0; i < (message?.calls?.assembleComponents ?? 0); i++) recordCompile('assembleComponents');
      for (let i = 0; i < (message?.calls?.assembleDesign ?? 0); i++) recordCompile('assembleDesign');
      if (message?.ok) job.resolve(message.value);
      else job.reject(asError(message?.error));
      dispatch();
    });
    instance.on('error', error => failWorker(instance, asError(error)));
    instance.on('exit', code => {
      if (worker === instance) failWorker(instance, new Error(`Studio 판정 worker가 예기치 않게 종료됐습니다 (${code}).`));
    });
  }

  worker.ref();
  active = queue.shift();
  const instance = worker;
  watchdog = setTimeout(() => {
    const error = new Error(`Studio 판정 worker가 ${CORE_TIMEOUT_MS}ms 안에 응답하지 않았습니다.`);
    failWorker(instance, error);
    void instance.terminate();
  }, CORE_TIMEOUT_MS);
  watchdog.unref();
  try {
    instance.postMessage(active.input);
  } catch (error) {
    const job = active;
    active = null;
    if (watchdog) clearTimeout(watchdog);
    watchdog = null;
    job.reject(asError(error));
    dispatch();
  }
}

/** @param {{family: object, cq: object, registry: object, diagnosticRequestId?: string | null}} input */
export function evaluatePurposeHandoffInWorker(input) {
  return new Promise((resolve, reject) => {
    if (queue.length >= MAX_QUEUED) {
      reject(new Error('Studio 판정 대기열이 가득 찼습니다. 다시 선택해 주세요.'));
      return;
    }
    queue.push({input, resolve, reject});
    dispatch();
  });
}
