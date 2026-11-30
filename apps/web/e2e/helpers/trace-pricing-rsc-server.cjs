'use strict';

// CI-only Node preload: correlate application stages with small, sanitized HTTP events.
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const originalEmit = http.Server.prototype.emit;
const marker = Symbol.for('dsk.ci.pricingRscTrace');
const sockets = new WeakMap();
let nextRequest = 0;
let nextSocket = 0;

const traceEnabled = process.env.W6B_DIAGNOSTICS === '1';
const stamp = () => new Date().toISOString();
const digest = value => crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);

if (traceEnabled && !http.Server.prototype[marker]) {
  Object.defineProperty(http.Server.prototype, marker, {value: true});
  http.Server.prototype.emit = function emitWithPricingRscTrace(event, ...args) {
    if (event === 'connection') {
      const [socket] = args;
      const socketId = ++nextSocket;
      sockets.set(socket, socketId);
      const connectedAt = process.hrtime.bigint();
      const logSocket = (stage, extra = {}) => process.stderr.write(`[ci-rsc-socket] ${JSON.stringify({stage, at: stamp(), elapsedMs: Math.round(Number(process.hrtime.bigint() - connectedAt) / 1e5) / 10, pid: process.pid, socketId, ...extra})}\n`);
      logSocket('connection-open', {remoteAddress: socket.remoteAddress, remotePort: socket.remotePort});
      let firstLine = '';
      socket.on('data', chunk => {
        if (firstLine.includes('\r\n')) return;
        firstLine += chunk.toString('latin1');
        if (firstLine.length > 8192) firstLine = firstLine.slice(0, 8192);
        const end = firstLine.indexOf('\r\n');
        if (end >= 0) {
          const match = /^(GET|HEAD|POST|PUT|DELETE|OPTIONS|PATCH) ([^ ]+) HTTP\//.exec(firstLine.slice(0, end));
          if (match) logSocket('request-line-received', {method: match[1], uriHash: digest(match[2]), firstDataBytes: chunk.length});
        }
      });
      socket.once('timeout', () => logSocket('socket-timeout'));
      socket.once('error', error => logSocket('socket-error', {errorCode: error && error.code || 'unknown'}));
      socket.once('close', hadError => logSocket('socket-closed', {hadError: Boolean(hadError)}));
    }
    if (event === 'request') {
      const [req, res] = args;
      const uri = req.url || '/';
      const isPricingPath = uri.split('?')[0] === '/components/purpose/card/pricing';
      const isRsc = isPricingPath && /(?:^|[?&])_rsc=/.test(uri);
      const isPricingDocument = isPricingPath && !isRsc;
      const isRender = uri.startsWith('/platform/render?');
      if (isPricingDocument || isRsc || isRender) {
        const requestId = `w6b-${process.pid}-${++nextRequest}`;
        const socket = req.socket;
        if (!sockets.has(socket)) sockets.set(socket, ++nextSocket);
        socket.__w6bRequestCount = (socket.__w6bRequestCount || 0) + 1;
        req.headers['x-w6b-diag-id'] = requestId;
        const started = process.hrtime.bigint();
        const uriHash = digest(uri);
        let headerLogged = false;
        const log = (stage, extra = {}) => {
          const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
          const line = `[ci-rsc-server] ${JSON.stringify({stage, at: stamp(), elapsedMs: Math.round(elapsedMs * 10) / 10, pid: process.pid, requestId, route: isPricingDocument ? 'pricing-document' : isRsc ? 'pricing-rsc' : 'platform-render', uriHash, socketId: sockets.get(socket), socketRequest: socket.__w6bRequestCount, method: req.method, statusCode: res.statusCode, writableFinished: res.writableFinished, ...extra})}\n`;
          process.stderr.write(line);
          if (process.env.W6B_DIAGNOSTICS_PATH) fs.appendFileSync(process.env.W6B_DIAGNOSTICS_PATH, line);
        };
        log('request-received');
        const originalWriteHead = res.writeHead;
        res.writeHead = function writeHeadWithTrace(...writeArgs) {
          if (!headerLogged) {
            headerLogged = true;
            log('first-headers-sent');
          }
          return originalWriteHead.apply(this, writeArgs);
        };
        res.once('finish', () => log('response-finished'));
        res.once('close', () => log('response-closed'));
        res.once('error', error => log('response-error', {errorCode: error && error.code || 'unknown'}));
        socket.once('error', error => log('socket-error', {errorCode: error && error.code || 'unknown'}));
        socket.once('close', hadError => log('socket-closed', {hadError: Boolean(hadError)}));
      }
    }
    return originalEmit.call(this, event, ...args);
  };
}
