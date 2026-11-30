import 'server-only';
import {AsyncLocalStorage} from 'node:async_hooks';

type Context = {id: string; started: bigint};
const context = new AsyncLocalStorage<Context>();
const enabled = () => process.env.W6B_DIAGNOSTICS === '1';

export function withW6BDiagnostic<T>(id: string | null | undefined, fn: () => T): T {
  if (!enabled() || !id) return fn();
  return context.run({id, started: process.hrtime.bigint()}, fn);
}

export function w6bMark(stage: string, data: Record<string, string | number | boolean | null> = {}) {
  if (!enabled()) return;
  const current = context.getStore();
  if (!current) return;
  const elapsedMs = Number(process.hrtime.bigint() - current.started) / 1e6;
  process.stderr.write(`[w6b-app] ${JSON.stringify({stage, at: new Date().toISOString(), elapsedMs: Math.round(elapsedMs * 10) / 10, pid: process.pid, requestId: current.id, ...data})}\n`);
}

export function w6bMeasure<T>(stage: string, fn: () => T, summarize: (value: T) => Record<string, string | number | boolean | null> = () => ({})): T {
  const started = process.hrtime.bigint();
  w6bMark(`${stage}-start`);
  try {
    const value = fn();
    w6bMark(`${stage}-end`, {durationMs: Math.round(Number(process.hrtime.bigint() - started) / 1e5) / 10, ...summarize(value)});
    return value;
  } catch (error) {
    w6bMark(`${stage}-throw`, {durationMs: Math.round(Number(process.hrtime.bigint() - started) / 1e5) / 10, error: error instanceof Error ? error.name : 'unknown'});
    throw error;
  }
}
