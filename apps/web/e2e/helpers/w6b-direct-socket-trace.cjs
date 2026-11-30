'use strict';
const crypto = require('node:crypto');
const http = require('node:http');
const marker = Symbol.for('dsk.w6bDirectSocketTrace');
const sockets = new WeakMap();
let nextSocket = 0;
let nextRequest = 0;
const enabled = process.env.W6B_DIRECT_DIAGNOSTICS === '1';
const digest = value => crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
const stamp = () => new Date().toISOString();
const emit = (stage, fields = {}) => process.stderr.write(`[w6b-direct-origin] ${JSON.stringify({stage, at: stamp(), pid: process.pid, ...fields})}\n`);
const originalEmit = http.Server.prototype.emit;
if (enabled && !http.Server.prototype[marker]) {
  Object.defineProperty(http.Server.prototype, marker, {value: true});
  http.Server.prototype.emit = function tracedEmit(event, ...args) {
    if (event === 'connection') {
      const [socket] = args;
      const socketId = ++nextSocket;
      sockets.set(socket, socketId);
      const connectedAt = process.hrtime.bigint();
      const sockLog = (stage, fields = {}) => emit(stage, {socketId, elapsedMs: Math.round(Number(process.hrtime.bigint() - connectedAt) / 1e5) / 10, socketTimeoutMs: socket.timeout, ...fields});
      sockLog('connection-open', {remoteAddress: socket.remoteAddress, remotePort: socket.remotePort, serverKeepAliveTimeoutMs: this.keepAliveTimeout, serverHeadersTimeoutMs: this.headersTimeout});
      let head = Buffer.alloc(0);
      socket.on('data', chunk => {
        if (head.includes(Buffer.from('\r\n'))) return;
        head = Buffer.concat([head, chunk]).subarray(0, 8192);
        const end = head.indexOf('\r\n');
        if (end >= 0) {
          const match = /^(GET|HEAD|POST|PUT|DELETE|OPTIONS|PATCH) ([^ ]+) HTTP\//.exec(head.subarray(0, end).toString('latin1'));
          if (match) sockLog('request-line-received', {method: match[1], uriHash: digest(match[2])});
        }
      });
      socket.on('timeout', () => sockLog('socket-timeout'));
      socket.on('error', error => sockLog('socket-error', {errorCode: error?.code || 'unknown'}));
      socket.on('close', hadError => sockLog('socket-closed', {hadError: Boolean(hadError)}));
    }
    if (event === 'request') {
      const [req, res] = args;
      if ((req.url || '').startsWith('/platform/render?')) {
        const socket = req.socket;
        const requestId = `w6b-direct-${process.pid}-${++nextRequest}`;
        const started = process.hrtime.bigint();
        const fields = {requestId, method: req.method, uriHash: digest(req.url), socketId: sockets.get(socket), socketRequest: socket.__w6bDirectRequestCount = (socket.__w6bDirectRequestCount || 0) + 1};
        const mark = stage => emit(stage, {...fields, elapsedMs: Math.round(Number(process.hrtime.bigint() - started) / 1e5) / 10, statusCode: res.statusCode, writableFinished: res.writableFinished});
        mark('request-received');
        res.once('finish', () => mark('response-finished'));
        res.once('close', () => mark('response-closed'));
        res.once('error', error => mark('response-error'));
      }
    }
    return originalEmit.call(this, event, ...args);
  };
}
