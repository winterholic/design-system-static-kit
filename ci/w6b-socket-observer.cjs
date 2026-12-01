// Read-only HTTP/socket observation for the W6B diagnostic run.
// It never reads query strings or bodies, and it does not install rejection handlers.
const fs = require('node:fs');
const {errorMonitor} = require('node:events');
const http = require('node:http');
const https = require('node:https');

const logPath = process.env.OBSERVER_LOG;
const stream = logPath ? fs.createWriteStream(logPath, {flags: 'a'}) : null;
let socketSequence = 0;
const socketIds = new WeakMap();
const lastRequest = new WeakMap();
const clientObserved = new WeakSet();
const originalEmit = http.Server.prototype.emit;
const originalHttpRequest = http.request;
const originalHttpsRequest = https.request;

function socketId(socket) {
  if (!socketIds.has(socket)) socketIds.set(socket, ++socketSequence);
  return socketIds.get(socket);
}

function record(event, fields = {}) {
  if (!stream || stream.destroyed) return;
  const row = {at: new Date().toISOString(), pid: process.pid, event, ...fields};
  stream.write(`${JSON.stringify(row)}\n`);
}

function requestKind(userAgent = '') {
  if (/^Playwright\//i.test(userAgent)) return 'api-request-context';
  if (/Chrome\//i.test(userAgent)) return 'browser';
  return 'other';
}

http.Server.prototype.emit = function(event, ...args) {
  if (event === 'connection' && args[0]) {
    const socket = args[0];
    const sid = socketId(socket);
    record('server-connection', {sid, localPort: socket.localPort, remotePort: socket.remotePort});
    socket.on('end', () => record('server-socket-end-fin', {sid, remotePort: socket.remotePort, ...lastRequest.get(socket)}));
    socket.on('close', hadError => record('server-socket-close', {sid, hadError, bytesRead: socket.bytesRead, bytesWritten: socket.bytesWritten, ...lastRequest.get(socket)}));
    socket.on(errorMonitor, error => record('server-socket-error', {sid, code: error.code, ...lastRequest.get(socket)}));
  }
  if (event === 'request' && args[0] && args[1]) {
    const [request, response] = args;
    const socket = request.socket;
    const userAgent = request.headers['user-agent'] || '';
    const fields = {
      sid: socketId(socket),
      method: request.method,
      path: (request.url || '').split('?')[0],
      localPort: socket.localPort,
      remotePort: socket.remotePort,
      clientKind: requestKind(userAgent),
      userAgent,
    };
    lastRequest.set(socket, fields);
    record('server-request', fields);
    response.on('finish', () => record('server-response-finish', {...fields, status: response.statusCode, writableFinished: response.writableFinished}));
    response.on('close', () => record('server-response-close', {...fields, status: response.statusCode, writableFinished: response.writableFinished, destroyed: response.destroyed}));
    response.on(errorMonitor, error => record('server-response-error', {...fields, status: response.statusCode, code: error.code}));
  }
  return originalEmit.call(this, event, ...args);
};

function observeRequest(original, protocol) {
  return function(...args) {
    const request = original.apply(this, args);
    let method = request.method;
    let pathname = '';
    try {
      const input = args[0];
      if (typeof input === 'string' || input instanceof URL) pathname = new URL(String(input)).pathname;
      else if (input && typeof input === 'object') pathname = (input.path || input.pathname || '/').split('?')[0];
    } catch {}
    const fields = {protocol, method, path: pathname};
    record('client-request-created', fields);
    request.on('socket', socket => {
      record('client-socket-assigned', {...fields, reusedSocket: request.reusedSocket, localPort: socket.localPort, remotePort: socket.remotePort});
      if (!clientObserved.has(socket)) {
        clientObserved.add(socket);
        socket.on('end', () => record('client-socket-end-fin', {...fields, localPort: socket.localPort, remotePort: socket.remotePort}));
        socket.on('close', hadError => record('client-socket-close', {...fields, hadError, localPort: socket.localPort, remotePort: socket.remotePort}));
        socket.on(errorMonitor, error => record('client-socket-error', {...fields, code: error.code, localPort: socket.localPort, remotePort: socket.remotePort}));
      }
    });
    request.on('finish', () => record('client-request-finish', fields));
    request.on('response', response => record('client-response', {...fields, status: response.statusCode}));
    request.on(errorMonitor, error => record('client-request-error', {...fields, code: error.code, reusedSocket: request.reusedSocket}));
    request.on('close', () => record('client-request-close', {...fields, aborted: request.aborted, reusedSocket: request.reusedSocket}));
    return request;
  };
}

http.request = observeRequest(originalHttpRequest, 'http');
https.request = observeRequest(originalHttpsRequest, 'https');
process.on('uncaughtExceptionMonitor', error => record('uncaught-exception-monitor', {name: error.name, code: error.code}));
