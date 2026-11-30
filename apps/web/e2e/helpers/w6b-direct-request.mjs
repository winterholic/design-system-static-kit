import {createHash} from 'node:crypto';
import {mkdirSync, writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {request} from '@playwright/test';
import * as service from '@winterholic/design-system-static-kit/service';

const origin = 'http://127.0.0.1:4310';
const legacy = {
  purpose: 'saas-landing', candidates: 4,
  components: [1, 2, 3].map(n => ({
    base: 'base-component:card-surface', family: 'family:bold',
    content: {id: `c${n}`, title: `Legacy ${n}`, body: `Legacy ${n} 내용`},
  })),
};
const token = Buffer.from(JSON.stringify(legacy)).toString('base64url');
const path = `/platform/render?r=${token}`;
const targetHash = createHash('sha256').update(path).digest('hex').slice(0, 16);
const evidence = process.env.W6B_EVIDENCE_DIR || 'evidence';
mkdirSync(evidence, {recursive: true});
const lines = [];
const stamp = () => new Date().toISOString();
const log = (event, data = {}) => {
  const row = {event, at: stamp(), monoMs: Math.round(performance.now() * 10) / 10, ...data};
  lines.push(JSON.stringify(row));
  process.stdout.write(`${JSON.stringify(row)}\n`);
};
const core = () => {
  const startedAt = stamp();
  const t0 = performance.now();
  const result = service.assembleDesign(legacy, {include: ['html', 'css', 'tokens', 'manifest', 'blueprint', 'script', 'standalone']});
  const durationMs = Math.round((performance.now() - t0) * 10) / 10;
  if (!result.ok) throw new Error(result.errors[0].message);
  const expected = Buffer.from(result.value.candidates[0].value.standalone, 'utf8');
  log('core-designOf', {startedAt, durationMs, expectedBytes: expected.length, expectedSha256: createHash('sha256').update(expected).digest('hex')});
  return expected;
};
const send = async (ctx, label, expected, priorCompletedAt = null) => {
  const startedAt = stamp();
  log('client-get-start', {label, startedAt, priorCompletedAt, path, uriHash: targetHash});
  const t0 = performance.now();
  try {
    const response = await ctx.get(`${origin}${path}`, {timeout: 30000});
    const body = await response.body();
    const completedAt = stamp();
    const matchesCore = body.equals(expected);
    const row = {
      label, startedAt, completedAt, priorCompletedAt,
      durationMs: Math.round((performance.now() - t0) * 10) / 10,
      status: response.status(), bytes: body.length, matchesCore,
      bodySha256: createHash('sha256').update(body).digest('hex'), uriHash: targetHash,
    };
    log('client-get-finished', row);
    if (response.status() !== 200 || !matchesCore) throw new Error(`HTTP ${response.status()} / Core bytes equal=${matchesCore} (${label})`);
    return completedAt;
  } catch (error) {
    log('client-get-error', {label, startedAt, priorCompletedAt, durationMs: Math.round((performance.now() - t0) * 10) / 10, name: error?.name, message: String(error), uriHash: targetHash});
    throw error;
  }
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const samples = [];

try {
  if (targetHash !== '82a5fd873bf1bd3d') throw new Error(`legacy URI hash mismatch: ${targetHash}`);
  log('identity', {productSha: process.env.PRODUCT_SHA, overlaySha: process.env.OVERLAY_SHA, node: process.version, playwright: process.env.PLAYWRIGHT_VERSION, origin, path, uriHash: targetHash, repeats: {sameContextImmediate: 5, newContextImmediate: 5, coreDelaySameContext: 3, idleBoundaryMs: [4800, 5200], idleBoundaryRepeats: 3}});

  for (let i = 1; i <= 5; i++) {
    const expected = core();
    const ctx = await request.newContext();
    try {
      const prior = await send(ctx, `same-context-immediate-${i}-first`, expected);
      const follow = await send(ctx, `same-context-immediate-${i}-follow`, expected, prior);
      samples.push({case: 'same-context-immediate', i, prior, follow});
    } finally { await ctx.dispose(); }
  }
  for (let i = 1; i <= 5; i++) {
    const expected = core();
    const firstCtx = await request.newContext();
    const secondCtx = await request.newContext();
    try {
      const prior = await send(firstCtx, `new-context-immediate-${i}-first`, expected);
      const follow = await send(secondCtx, `new-context-immediate-${i}-follow`, expected, prior);
      samples.push({case: 'new-context-immediate', i, prior, follow});
    } finally { await firstCtx.dispose(); await secondCtx.dispose(); }
  }
  for (let i = 1; i <= 3; i++) {
    const ctx = await request.newContext();
    try {
      const firstExpected = core();
      const prior = await send(ctx, `same-context-core-delay-${i}-first`, firstExpected);
      const coreStartedAt = stamp();
      const expected = core();
      const coreFinishedAt = stamp();
      const follow = await send(ctx, `same-context-core-delay-${i}-follow`, expected, prior);
      samples.push({case: 'same-context-core-delay', i, prior, coreStartedAt, coreFinishedAt, follow});
    } finally { await ctx.dispose(); }
  }
  for (const idleMs of [4800, 5200]) {
    for (let i = 1; i <= 3; i++) {
      const ctx = await request.newContext();
      try {
        const expected = core();
        const prior = await send(ctx, `same-context-idle-${idleMs}ms-${i}-first`, expected);
        log('idle-wait-start', {label: `same-context-idle-${idleMs}ms-${i}`, idleMs, priorCompletedAt: prior});
        await pause(idleMs);
        const follow = await send(ctx, `same-context-idle-${idleMs}ms-${i}-follow`, expected, prior);
        samples.push({case: 'same-context-idle', idleMs, i, prior, follow});
      } finally { await ctx.dispose(); }
    }
  }
  writeFileSync(`${evidence}/summary.json`, JSON.stringify({productSha: process.env.PRODUCT_SHA, overlaySha: process.env.OVERLAY_SHA, node: process.version, playwright: process.env.PLAYWRIGHT_VERSION, origin, legacyUriHash: targetHash, repeats: {sameContextImmediate: 5, newContextImmediate: 5, coreDelaySameContext: 3, idleBoundaryMs: [4800, 5200], idleBoundaryRepeats: 3}, samples}, null, 2) + '\n');
  log('experiment-complete', {samples: samples.length, allHttp200AndCoreBytesEqual: true});
} catch (error) {
  log('experiment-failed', {name: error?.name, message: String(error)});
  writeFileSync(`${evidence}/summary.json`, JSON.stringify({productSha: process.env.PRODUCT_SHA, overlaySha: process.env.OVERLAY_SHA, node: process.version, playwright: process.env.PLAYWRIGHT_VERSION, origin, legacyUriHash: targetHash, samples, failure: String(error)}, null, 2) + '\n');
  process.exitCode = 1;
} finally {
  writeFileSync(`${evidence}/client.jsonl`, lines.join('\n') + '\n');
}
