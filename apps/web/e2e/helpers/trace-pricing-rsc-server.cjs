'use strict';

// CI-only tracing for pricing route headers, streamed bytes, responses and request-scoped Core events.
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const {AsyncLocalStorage} = require('node:async_hooks');
const originalEmit = http.Server.prototype.emit;
const marker = Symbol.for('dsk.ci.pricingRscTrace');
const sockets = new WeakMap();
let nextRequest = 0;
let nextSocket = 0;
globalThis.__w6bRequestContext ||= new AsyncLocalStorage();

const enabled = process.env.W6B_DIAGNOSTICS === '1';
const stamp = () => new Date().toISOString();
const digest = value => crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
const log = event => {
  const line = `[ci-rsc-server] ${JSON.stringify(event)}\n`;
  process.stderr.write(line);
  if (process.env.W6B_DIAGNOSTICS_PATH) fs.appendFileSync(process.env.W6B_DIAGNOSTICS_PATH, line);
};

if (enabled && !http.Server.prototype[marker]) {
  Object.defineProperty(http.Server.prototype, marker, {value: true});
  http.Server.prototype.emit = function emitWithPricingRscTrace(event, ...args) {
    if (event === 'request') {
      const [req, res] = args;
      const uri = req.url || '/';
      const isPricingPath = uri.split('?')[0] === '/components/purpose/card/pricing';
      const isRsc = isPricingPath && /(?:^|[?&])_rsc=/.test(uri);
      const isDocument = isPricingPath && !isRsc;
      const isRender = uri.startsWith('/platform/render?');
      if (isPricingPath || isRender) {
        const requestId = `w6b-${process.pid}-${++nextRequest}`;
        const socket = req.socket;
        if (!sockets.has(socket)) sockets.set(socket, ++nextSocket);
        socket.__w6bRequestCount = (socket.__w6bRequestCount || 0) + 1;
        req.headers['x-w6b-diag-id'] = requestId;
        const started = process.hrtime.bigint();
        const uriHash = digest(uri);
        const route = isDocument ? 'pricing-document' : isRsc ? 'pricing-rsc' : 'platform-render';
        const query = new URL(uri, 'http://127.0.0.1').searchParams;
        const selection = {};
        for (const key of ['visual', 'device', 'palette', 'set', 'type', 'mode', ...[...query.keys()].filter(key => key.startsWith('v_') || key.startsWith('p_'))]) {
          if (query.has(key)) selection[key] = query.get(key);
        }
        let byteCount = 0;
        let firstBytesLogged = false;
        const write = res.write;
        const end = res.end;
        const writeHead = res.writeHead;
        const logStage = (stage, extra = {}) => log({stage, at: stamp(), elapsedMs: Math.round(Number(process.hrtime.bigint() - started) / 1e5) / 10, pid: process.pid, requestId, route, uriHash, socketId: sockets.get(socket), socketRequest: socket.__w6bRequestCount, method: req.method, statusCode: res.statusCode, writableFinished: res.writableFinished, byteCount, selection, ...extra});
        logStage('request-received');
        res.writeHead = function tracedWriteHead(...writeArgs) { const result = writeHead.apply(this, writeArgs); logStage('first-headers-sent', {headers: this.getHeaders()}); return result; };
        const countChunk = chunk => {
          if (chunk == null) return;
          const size = Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
          byteCount += size;
          if (!firstBytesLogged && size) { firstBytesLogged = true; logStage('first-response-bytes', {chunkBytes: size}); }
        };
        res.write = function tracedWrite(chunk, ...writeArgs) { countChunk(chunk); return write.call(this, chunk, ...writeArgs); };
        res.end = function tracedEnd(chunk, ...writeArgs) { countChunk(chunk); return end.call(this, chunk, ...writeArgs); };
        res.once('finish', () => logStage('response-finished'));
        res.once('close', () => logStage('response-closed'));
        res.once('error', error => logStage('response-error', {errorCode: error && error.code || 'unknown'}));
        socket.once('error', error => logStage('socket-error', {errorCode: error && error.code || 'unknown'}));
        const context = globalThis.__w6bRequestContext;
        return context.run(requestId, () => originalEmit.call(this, event, ...args));
      }
    }
    return originalEmit.call(this, event, ...args);
  };
}
