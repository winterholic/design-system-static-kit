'use strict';

// CI-only Node preload: observe the selected Next server's HTTP ingress and
// response lifecycle without changing application routes or response bytes.
const http = require('node:http');
const originalEmit = http.Server.prototype.emit;
const marker = Symbol.for('dsk.ci.pricingRscTrace');

if (!http.Server.prototype[marker]) {
  Object.defineProperty(http.Server.prototype, marker, {value: true});
  http.Server.prototype.emit = function emitWithPricingRscTrace(event, ...args) {
    if (event === 'request') {
      const [req, res] = args;
      const path = req.url || '';
      if (path.startsWith('/components/purpose/card/pricing?') && /(?:^|[?&])_rsc=/.test(path)) {
        const started = process.hrtime.bigint();
        const log = (stage, extra = {}) => {
          const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
          process.stderr.write(`[ci-rsc-server] ${JSON.stringify({stage, at: new Date().toISOString(), elapsedMs: Math.round(elapsedMs * 10) / 10, method: req.method, url: path, statusCode: res.statusCode, writableFinished: res.writableFinished, ...extra})}\n`);
        };
        log('request-received');
        res.once('finish', () => log('response-finished'));
        res.once('close', () => log('response-closed'));
      }
    }
    return originalEmit.call(this, event, ...args);
  };
}
